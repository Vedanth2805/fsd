const Department = require('../models/Department');
const Token = require('../models/Token');
const QueueCounter = require('../models/QueueCounter');
const ApiError = require('../utils/ApiError');
const { getServiceDate } = require('./dateService');
const {
  TOKEN_STATUS,
  ACTIVE_TOKEN_STATUSES,
  ALLOWED_TRANSITIONS,
  RECENT_COMPLETED_LIMIT,
} = require('../utils/constants');

/**
 * Computes average service duration (in minutes) from the most recent completed tokens
 * for the given department and service date, falling back to department.defaultServiceMinutes.
 */
async function getDepartmentServiceTimeStats(department, serviceDate = getServiceDate()) {
  const recentServed = await Token.find({
    department: department._id,
    serviceDate,
    status: TOKEN_STATUS.SERVED,
    calledAt: { $ne: null },
    completedAt: { $ne: null },
  })
    .sort({ completedAt: -1 })
    .limit(RECENT_COMPLETED_LIMIT)
    .select('calledAt completedAt')
    .lean();

  const durationsMinutes = recentServed
    .map((t) => (new Date(t.completedAt).getTime() - new Date(t.calledAt).getTime()) / 60000)
    .filter((mins) => Number.isFinite(mins) && mins >= 0);

  if (durationsMinutes.length === 0) {
    return {
      averageServiceMinutes: department.defaultServiceMinutes,
      estimateSource: 'DEPARTMENT_DEFAULT',
      completedSampleCount: 0,
      defaultServiceMinutes: department.defaultServiceMinutes,
    };
  }

  const totalMinutes = durationsMinutes.reduce((sum, m) => sum + m, 0);
  const averageServiceMinutes = Number((totalMinutes / durationsMinutes.length).toFixed(2));

  return {
    averageServiceMinutes,
    estimateSource: 'RECENT_AVERAGE',
    completedSampleCount: durationsMinutes.length,
    defaultServiceMinutes: department.defaultServiceMinutes,
  };
}

/**
 * Concurrency-safe sequence number allocation per (department, serviceDate).
 * Retries once if simultaneous first-of-day upserts race on the unique counter index.
 */
async function allocateNextSequence(departmentId, serviceDate) {
  try {
    const counter = await QueueCounter.findOneAndUpdate(
      { department: departmentId, serviceDate },
      { $inc: { lastSequence: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    return counter.lastSequence;
  } catch (err) {
    if (err.code === 11000) {
      const counter = await QueueCounter.findOneAndUpdate(
        { department: departmentId, serviceDate },
        { $inc: { lastSequence: 1 } },
        { new: true }
      );
      if (counter) {
        return counter.lastSequence;
      }
    }
    throw err;
  }
}

/**
 * Validates allowed token status transitions and throws an ApiError(400) if invalid.
 */
function validateTransition(currentStatus, nextStatus) {
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    if (allowed.length === 0) {
      throw new ApiError(
        400,
        `Token is in terminal status '${currentStatus}' and cannot transition to '${nextStatus}'.`
      );
    }
    throw new ApiError(
      400,
      `Invalid status transition from '${currentStatus}' to '${nextStatus}'.`
    );
  }
}

/**
 * Generates a new digital token for a visitor in an active department.
 * Prevents duplicate active tokens for the same user, department, and serviceDate.
 */
async function generateTokenForVisitor({ userId, departmentId }) {
  const department = await Department.findById(departmentId);
  if (!department) {
    throw new ApiError(404, 'Selected department was not found.');
  }
  if (!department.isActive) {
    throw new ApiError(400, 'This department is currently inactive and not issuing tokens.');
  }

  const serviceDate = getServiceDate();

  const existingActive = await Token.findOne({
    user: userId,
    department: department._id,
    serviceDate,
    status: { $in: ACTIVE_TOKEN_STATUSES },
  });

  if (existingActive) {
    throw new ApiError(
      409,
      `You already have an active token (${existingActive.tokenNumber}) for ${department.name} today.`
    );
  }

  const sequenceNumber = await allocateNextSequence(department._id, serviceDate);
  const tokenNumber = `${department.code}-${String(sequenceNumber).padStart(3, '0')}`;

  let createdToken;
  try {
    createdToken = await Token.create({
      tokenNumber,
      sequenceNumber,
      user: userId,
      department: department._id,
      serviceDate,
      status: TOKEN_STATUS.WAITING,
    });
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(
        409,
        `You already have an active token for ${department.name} today.`
      );
    }
    throw err;
  }

  const statusSummary = await getTokenLiveStatus(createdToken._id);
  return statusSummary;
}

/**
 * Builds the live queue status and dynamic waiting-time estimate for a token.
 */
async function getTokenLiveStatus(tokenId) {
  const token = await Token.findById(tokenId)
    .populate('department', 'name code description counters defaultServiceMinutes isActive')
    .populate('user', 'name email role')
    .populate('lastActionBy', 'name role');

  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  const department = token.department;
  const serviceDate = token.serviceDate;

  const [currentlyServing, waitingAhead, totalWaiting, stats] = await Promise.all([
    Token.findOne({
      department: department._id,
      serviceDate,
      status: TOKEN_STATUS.SERVING,
    })
      .select('tokenNumber sequenceNumber calledAt status')
      .lean(),
    token.status === TOKEN_STATUS.WAITING
      ? Token.countDocuments({
          department: department._id,
          serviceDate,
          status: TOKEN_STATUS.WAITING,
          sequenceNumber: { $lt: token.sequenceNumber },
        })
      : Promise.resolve(0),
    Token.countDocuments({
      department: department._id,
      serviceDate,
      status: TOKEN_STATUS.WAITING,
    }),
    getDepartmentServiceTimeStats(department, serviceDate),
  ]);

  const queuePosition = token.status === TOKEN_STATUS.WAITING ? waitingAhead + 1 : null;
  const estimatedWaitMinutes =
    token.status === TOKEN_STATUS.WAITING
      ? Math.round(waitingAhead * stats.averageServiceMinutes)
      : 0;

  return {
    token,
    department,
    serviceDate,
    currentServingToken: currentlyServing ? currentlyServing.tokenNumber : null,
    currentServingDetails: currentlyServing || null,
    waitingAhead,
    queuePosition,
    totalWaiting,
    estimatedWaitMinutes,
    averageServiceMinutes: stats.averageServiceMinutes,
    estimateSource: stats.estimateSource,
    completedSampleCount: stats.completedSampleCount,
    estimateDisclaimer:
      'Estimated waiting time only, calculated from recent completed service durations. Actual wait times may vary.',
    lastUpdatedAt: new Date().toISOString(),
  };
}

/**
 * Calls the earliest eligible WAITING token for a department queue.
 * Enforces a single active SERVING token per department per day.
 */
async function callNextToken({ departmentId, staffUserId }) {
  const department = await Department.findById(departmentId);
  if (!department) {
    throw new ApiError(404, 'Department not found.');
  }

  const serviceDate = getServiceDate();

  const alreadyServing = await Token.findOne({
    department: department._id,
    serviceDate,
    status: TOKEN_STATUS.SERVING,
  });

  if (alreadyServing) {
    throw new ApiError(
      409,
      `Token ${alreadyServing.tokenNumber} is currently serving. Mark it as served or absent before calling the next token.`
    );
  }

  const nextToken = await Token.findOneAndUpdate(
    {
      department: department._id,
      serviceDate,
      status: TOKEN_STATUS.WAITING,
    },
    {
      $set: {
        status: TOKEN_STATUS.SERVING,
        calledAt: new Date(),
        lastActionBy: staffUserId,
      },
    },
    {
      sort: { sequenceNumber: 1 },
      new: true,
    }
  )
    .populate('user', 'name email')
    .populate('department', 'name code');

  if (!nextToken) {
    throw new ApiError(404, 'No waiting tokens in the queue for today.');
  }

  return nextToken;
}

/**
 * Transitions a SERVING token to SERVED and records completion time.
 */
async function markTokenServed({ tokenId, staffUser }) {
  const token = await Token.findById(tokenId);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  const assigned = (staffUser.assignedDepartments || []).map((id) => id.toString());
  if (!assigned.includes(token.department.toString())) {
    throw new ApiError(403, 'Access denied. You are not assigned to this token’s department.');
  }

  validateTransition(token.status, TOKEN_STATUS.SERVED);

  token.status = TOKEN_STATUS.SERVED;
  token.completedAt = new Date();
  token.lastActionBy = staffUser._id;
  await token.save();

  return token.populate([
    { path: 'user', select: 'name email' },
    { path: 'department', select: 'name code defaultServiceMinutes' },
  ]);
}

/**
 * Transitions a WAITING or SERVING token to ABSENT.
 */
async function markTokenAbsent({ tokenId, staffUser }) {
  const token = await Token.findById(tokenId);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  const assigned = (staffUser.assignedDepartments || []).map((id) => id.toString());
  if (!assigned.includes(token.department.toString())) {
    throw new ApiError(403, 'Access denied. You are not assigned to this token’s department.');
  }

  validateTransition(token.status, TOKEN_STATUS.ABSENT);

  token.status = TOKEN_STATUS.ABSENT;
  token.completedAt = new Date();
  token.lastActionBy = staffUser._id;
  await token.save();

  return token.populate([
    { path: 'user', select: 'name email' },
    { path: 'department', select: 'name code' },
  ]);
}

/**
 * Allows the token owner to cancel an eligible WAITING token.
 */
async function cancelVisitorToken({ tokenId, userId }) {
  const token = await Token.findById(tokenId);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  if (token.user.toString() !== userId.toString()) {
    throw new ApiError(403, 'Access denied. You can only cancel your own tokens.');
  }

  validateTransition(token.status, TOKEN_STATUS.CANCELLED);

  token.status = TOKEN_STATUS.CANCELLED;
  token.cancelledAt = new Date();
  await token.save();

  return token.populate('department', 'name code');
}

/**
 * Returns full queue state for a department on a given date (used by staff dashboard).
 */
async function getDepartmentQueueSnapshot(departmentId, serviceDate = getServiceDate()) {
  const department = await Department.findById(departmentId);
  if (!department) {
    throw new ApiError(404, 'Department not found.');
  }

  const [tokens, stats] = await Promise.all([
    Token.find({ department: department._id, serviceDate })
      .sort({ sequenceNumber: 1 })
      .populate('user', 'name email')
      .populate('lastActionBy', 'name role')
      .lean(),
    getDepartmentServiceTimeStats(department, serviceDate),
  ]);

  const servingToken = tokens.find((t) => t.status === TOKEN_STATUS.SERVING) || null;
  const waitingTokens = tokens.filter((t) => t.status === TOKEN_STATUS.WAITING);
  const recentCompleted = tokens
    .filter((t) => [TOKEN_STATUS.SERVED, TOKEN_STATUS.ABSENT, TOKEN_STATUS.CANCELLED].includes(t.status))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .slice(0, 15);

  const counts = {
    waiting: waitingTokens.length,
    serving: servingToken ? 1 : 0,
    served: tokens.filter((t) => t.status === TOKEN_STATUS.SERVED).length,
    absent: tokens.filter((t) => t.status === TOKEN_STATUS.ABSENT).length,
    cancelled: tokens.filter((t) => t.status === TOKEN_STATUS.CANCELLED).length,
    total: tokens.length,
  };

  return {
    department,
    serviceDate,
    servingToken,
    waitingTokens,
    recentCompleted,
    counts,
    serviceTimeStats: stats,
    lastUpdatedAt: new Date().toISOString(),
  };
}

module.exports = {
  getDepartmentServiceTimeStats,
  allocateNextSequence,
  validateTransition,
  generateTokenForVisitor,
  getTokenLiveStatus,
  callNextToken,
  markTokenServed,
  markTokenAbsent,
  cancelVisitorToken,
  getDepartmentQueueSnapshot,
};

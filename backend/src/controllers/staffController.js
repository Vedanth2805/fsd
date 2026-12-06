const Token = require('../models/Token');
const Department = require('../models/Department');
const ApiError = require('../utils/ApiError');
const { TOKEN_STATUS } = require('../utils/constants');
const { getServiceDate } = require('../services/dateService');
const {
  getDepartmentQueueSnapshot,
  getDepartmentServiceTimeStats,
  callNextToken,
  markTokenServed,
  markTokenAbsent,
} = require('../services/queueService');

/**
 * GET /api/staff/queue/:departmentId
 */
async function getQueue(req, res, next) {
  try {
    const serviceDate = req.query.serviceDate || getServiceDate();
    const snapshot = await getDepartmentQueueSnapshot(req.params.departmentId, serviceDate);

    return res.status(200).json({
      success: true,
      ...snapshot,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/staff/queue/:departmentId/call-next
 */
async function callNext(req, res, next) {
  try {
    const token = await callNextToken({
      departmentId: req.params.departmentId,
      staffUserId: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: `Now serving token ${token.tokenNumber}.`,
      token,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/staff/tokens/:id/served
 */
async function serveToken(req, res, next) {
  try {
    const token = await markTokenServed({
      tokenId: req.params.id,
      staffUser: req.user,
    });

    const stats = await getDepartmentServiceTimeStats(token.department, token.serviceDate);

    return res.status(200).json({
      success: true,
      message: `Token ${token.tokenNumber} marked as served.`,
      token,
      serviceTimeStats: stats,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/staff/tokens/:id/absent
 */
async function markAbsent(req, res, next) {
  try {
    const token = await markTokenAbsent({
      tokenId: req.params.id,
      staffUser: req.user,
    });

    return res.status(200).json({
      success: true,
      message: `Token ${token.tokenNumber} marked as absent.`,
      token,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/staff/history/:departmentId
 */
async function getHistory(req, res, next) {
  try {
    const department = await Department.findById(req.params.departmentId);
    if (!department) {
      return next(new ApiError(404, 'Department not found.'));
    }

    const serviceDate = req.query.serviceDate || getServiceDate();
    const history = await Token.find({
      department: department._id,
      serviceDate,
      status: { $in: [TOKEN_STATUS.SERVED, TOKEN_STATUS.ABSENT, TOKEN_STATUS.CANCELLED] },
    })
      .sort({ updatedAt: -1 })
      .limit(50)
      .populate('user', 'name email')
      .populate('lastActionBy', 'name role')
      .lean();

    const formatted = history.map((item) => {
      let serviceDurationMinutes = null;
      if (item.status === TOKEN_STATUS.SERVED && item.calledAt && item.completedAt) {
        serviceDurationMinutes = Number(
          ((new Date(item.completedAt).getTime() - new Date(item.calledAt).getTime()) / 60000).toFixed(2)
        );
      }
      return {
        ...item,
        serviceDurationMinutes,
      };
    });

    return res.status(200).json({
      success: true,
      department,
      serviceDate,
      history: formatted,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getQueue,
  callNext,
  serveToken,
  markAbsent,
  getHistory,
};

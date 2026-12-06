const Token = require('../models/Token');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');
const { getServiceDate } = require('../services/dateService');
const {
  generateTokenForVisitor,
  getTokenLiveStatus,
  cancelVisitorToken,
} = require('../services/queueService');

/**
 * Checks whether the requesting user is permitted to inspect a specific token.
 */
function canAccessToken(user, token) {
  const tokenUserId = token.user?._id ? token.user._id.toString() : token.user.toString();
  const tokenDeptId = token.department?._id ? token.department._id.toString() : token.department.toString();

  if (user.role === ROLES.ADMIN) return true;
  if (user.role === ROLES.VISITOR) return tokenUserId === user._id.toString();
  if (user.role === ROLES.STAFF) {
    const assigned = (user.assignedDepartments || []).map((id) => id.toString());
    return assigned.includes(tokenDeptId) || tokenUserId === user._id.toString();
  }
  return false;
}

/**
 * POST /api/tokens (Visitor)
 */
async function createToken(req, res, next) {
  try {
    const result = await generateTokenForVisitor({
      userId: req.user._id,
      departmentId: req.body.departmentId,
    });

    return res.status(201).json({
      success: true,
      message: `Token ${result.token.tokenNumber} generated successfully.`,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/tokens/my (Visitor)
 */
async function getMyTokens(req, res, next) {
  try {
    const tokens = await Token.find({ user: req.user._id })
      .populate('department', 'name code description defaultServiceMinutes isActive')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      serviceDate: getServiceDate(),
      tokens,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/tokens/:id (Owner, assigned Staff, or Admin)
 */
async function getTokenById(req, res, next) {
  try {
    const token = await Token.findById(req.params.id)
      .populate('department', 'name code description counters defaultServiceMinutes isActive')
      .populate('user', 'name email role')
      .populate('lastActionBy', 'name role');

    if (!token) {
      return next(new ApiError(404, 'Token not found.'));
    }

    if (!canAccessToken(req.user, token)) {
      return next(new ApiError(403, 'Access denied. You cannot view another visitor’s token.'));
    }

    return res.status(200).json({
      success: true,
      token,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/tokens/:id/status (Owner, assigned Staff, or Admin)
 */
async function getTokenStatus(req, res, next) {
  try {
    const statusPayload = await getTokenLiveStatus(req.params.id);

    if (!canAccessToken(req.user, statusPayload.token)) {
      return next(new ApiError(403, 'Access denied. You cannot track another visitor’s token.'));
    }

    return res.status(200).json({
      success: true,
      ...statusPayload,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/tokens/:id/cancel (Token owner)
 */
async function cancelToken(req, res, next) {
  try {
    const cancelled = await cancelVisitorToken({
      tokenId: req.params.id,
      userId: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: `Token ${cancelled.tokenNumber} has been cancelled.`,
      token: cancelled,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createToken,
  getMyTokens,
  getTokenById,
  getTokenStatus,
  cancelToken,
};

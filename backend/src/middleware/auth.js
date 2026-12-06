const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

/**
 * Extracts and verifies JWT Bearer token, attaching the active User to req.user.
 */
async function protect(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new ApiError(401, 'Authentication required. Please provide a Bearer token.'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new ApiError(401, 'Authentication token is missing.'));
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub);

    if (!user) {
      return next(new ApiError(401, 'User account associated with this token no longer exists.'));
    }
    if (!user.isActive) {
      return next(new ApiError(403, 'Your account has been deactivated. Contact an administrator.'));
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new ApiError(401, 'Session expired. Please log in again.'));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new ApiError(401, 'Invalid authentication token.'));
    }
    return next(err);
  }
}

/**
 * Attaches req.user if a valid Bearer token is present; otherwise continues anonymously.
 */
async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next();
  }
  try {
    const token = authHeader.slice(7).trim();
    if (!token) return next();
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub);
    if (user && user.isActive) {
      req.user = user;
    }
  } catch (_err) {
    // Ignore invalid optional tokens on public routes
  }
  return next();
}

module.exports = { protect, optionalAuth };

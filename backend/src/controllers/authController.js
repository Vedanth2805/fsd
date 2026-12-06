const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * POST /api/auth/register
 * Public registration always creates a VISITOR account.
 */
async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return next(new ApiError(409, 'An account with this email already exists.'));
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: ROLES.VISITOR,
      assignedDepartments: [],
    });

    const token = signToken(user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Authenticates a user by email and password and issues a JWT.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email })
      .select('+passwordHash')
      .populate('assignedDepartments', 'name code isActive');

    if (!user) {
      return next(new ApiError(401, 'Invalid email or password.'));
    }

    if (!user.isActive) {
      return next(new ApiError(403, 'Your account is deactivated. Contact an administrator.'));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new ApiError(401, 'Invalid email or password.'));
    }

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile.
 */
async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user._id).populate(
      'assignedDepartments',
      'name code description defaultServiceMinutes isActive'
    );
    return res.status(200).json({
      success: true,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, getMe };

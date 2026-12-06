const User = require('../models/User');
const Department = require('../models/Department');
const Token = require('../models/Token');
const ApiError = require('../utils/ApiError');
const { ROLES, TOKEN_STATUS } = require('../utils/constants');
const { getServiceDate } = require('../services/dateService');
const { getDepartmentServiceTimeStats } = require('../services/queueService');

/**
 * Validates that every ID in assignedDepartments belongs to an existing Department.
 */
async function validateDepartmentAssignments(departmentIds = []) {
  if (departmentIds.length === 0) return [];
  const uniqueIds = [...new Set(departmentIds.map((id) => id.toString()))];
  const foundCount = await Department.countDocuments({ _id: { $in: uniqueIds } });
  if (foundCount !== uniqueIds.length) {
    throw new ApiError(400, 'One or more assigned departments do not exist.');
  }
  return uniqueIds;
}

/**
 * GET /api/admin/dashboard
 */
async function getDashboard(req, res, next) {
  try {
    const serviceDate = req.query.serviceDate || getServiceDate();

    const [departments, dayTokens, totalUsers, totalStaff] = await Promise.all([
      Department.find().sort({ name: 1 }).lean(),
      Token.find({ serviceDate }).lean(),
      User.countDocuments({ role: ROLES.VISITOR }),
      User.countDocuments({ role: ROLES.STAFF }),
    ]);

    const summaryCounts = {
      totalTokens: dayTokens.length,
      waiting: dayTokens.filter((t) => t.status === TOKEN_STATUS.WAITING).length,
      serving: dayTokens.filter((t) => t.status === TOKEN_STATUS.SERVING).length,
      served: dayTokens.filter((t) => t.status === TOKEN_STATUS.SERVED).length,
      absent: dayTokens.filter((t) => t.status === TOKEN_STATUS.ABSENT).length,
      cancelled: dayTokens.filter((t) => t.status === TOKEN_STATUS.CANCELLED).length,
      activeDepartments: departments.filter((d) => d.isActive).length,
      totalDepartments: departments.length,
      totalVisitors: totalUsers,
      totalStaff,
    };

    const departmentBreakdown = await Promise.all(
      departments.map(async (dept) => {
        const deptTokens = dayTokens.filter(
          (t) => t.department.toString() === dept._id.toString()
        );
        const serving = deptTokens.find((t) => t.status === TOKEN_STATUS.SERVING);
        const stats = await getDepartmentServiceTimeStats(dept, serviceDate);

        return {
          departmentId: dept._id,
          name: dept.name,
          code: dept.code,
          isActive: dept.isActive,
          currentServingToken: serving ? serving.tokenNumber : null,
          waiting: deptTokens.filter((t) => t.status === TOKEN_STATUS.WAITING).length,
          serving: serving ? 1 : 0,
          served: deptTokens.filter((t) => t.status === TOKEN_STATUS.SERVED).length,
          absent: deptTokens.filter((t) => t.status === TOKEN_STATUS.ABSENT).length,
          cancelled: deptTokens.filter((t) => t.status === TOKEN_STATUS.CANCELLED).length,
          total: deptTokens.length,
          averageServiceMinutes: stats.averageServiceMinutes,
          estimateSource: stats.estimateSource,
        };
      })
    );

    return res.status(200).json({
      success: true,
      serviceDate,
      summary: summaryCounts,
      departmentBreakdown,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/users
 */
async function listUsers(req, res, next) {
  try {
    const filter = {};
    if (req.query.role && Object.values(ROLES).includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const users = await User.find(filter)
      .populate('assignedDepartments', 'name code isActive')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      users,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/staff
 */
async function createStaff(req, res, next) {
  try {
    const { name, email, password, role, assignedDepartments } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return next(new ApiError(409, 'An account with this email already exists.'));
    }

    const validDepartmentIds = await validateDepartmentAssignments(assignedDepartments || []);
    const passwordHash = await User.hashPassword(password);

    const user = await User.create({
      name,
      email,
      passwordHash,
      role: role || ROLES.STAFF,
      assignedDepartments: validDepartmentIds,
      isActive: true,
    });

    await user.populate('assignedDepartments', 'name code isActive');

    return res.status(201).json({
      success: true,
      message: `${user.role} account created successfully.`,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/staff/:id
 */
async function updateStaff(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return next(new ApiError(404, 'User not found.'));
    }

    if (req.body.isActive === false && user._id.toString() === req.user._id.toString()) {
      return next(new ApiError(400, 'You cannot deactivate your own admin account.'));
    }

    if (req.body.name !== undefined) user.name = req.body.name;
    if (req.body.role !== undefined) user.role = req.body.role;
    if (req.body.isActive !== undefined) user.isActive = Boolean(req.body.isActive);
    if (req.body.assignedDepartments !== undefined) {
      user.assignedDepartments = await validateDepartmentAssignments(req.body.assignedDepartments);
    }

    await user.save();
    await user.populate('assignedDepartments', 'name code isActive');

    return res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      user,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/tokens
 */
async function searchTokens(req, res, next) {
  try {
    const filter = {};
    if (req.query.departmentId) filter.department = req.query.departmentId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.serviceDate) filter.serviceDate = req.query.serviceDate;
    if (req.query.search) {
      const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.tokenNumber = new RegExp(escaped, 'i');
    }

    const tokens = await Token.find(filter)
      .populate('department', 'name code')
      .populate('user', 'name email')
      .populate('lastActionBy', 'name role')
      .sort({ serviceDate: -1, createdAt: -1 })
      .limit(200)
      .lean();

    return res.status(200).json({
      success: true,
      count: tokens.length,
      tokens,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboard,
  listUsers,
  createStaff,
  updateStaff,
  searchTokens,
};

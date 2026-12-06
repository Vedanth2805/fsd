const Department = require('../models/Department');
const Token = require('../models/Token');
const ApiError = require('../utils/ApiError');
const { ROLES, TOKEN_STATUS } = require('../utils/constants');
const { getServiceDate } = require('../services/dateService');
const { getDepartmentServiceTimeStats } = require('../services/queueService');

/**
 * Enriches a department document with today's live queue metrics.
 */
async function buildDepartmentSummary(department, serviceDate) {
  const [waitingCount, servingToken, stats] = await Promise.all([
    Token.countDocuments({
      department: department._id,
      serviceDate,
      status: TOKEN_STATUS.WAITING,
    }),
    Token.findOne({
      department: department._id,
      serviceDate,
      status: TOKEN_STATUS.SERVING,
    })
      .select('tokenNumber calledAt')
      .lean(),
    getDepartmentServiceTimeStats(department, serviceDate),
  ]);

  return {
    ...department.toJSON(),
    queueSummary: {
      serviceDate,
      waitingCount,
      currentServingToken: servingToken ? servingToken.tokenNumber : null,
      averageServiceMinutes: stats.averageServiceMinutes,
      estimateSource: stats.estimateSource,
      completedSampleCount: stats.completedSampleCount,
    },
  };
}

/**
 * GET /api/departments
 * Lists active departments (or all departments when requested by an ADMIN).
 */
async function listDepartments(req, res, next) {
  try {
    const includeInactive =
      req.query.includeInactive === 'true' && req.user?.role === ROLES.ADMIN;

    const filter = includeInactive ? {} : { isActive: true };
    const departments = await Department.find(filter).sort({ name: 1 });
    const serviceDate = getServiceDate();

    const enriched = await Promise.all(
      departments.map((dept) => buildDepartmentSummary(dept, serviceDate))
    );

    return res.status(200).json({
      success: true,
      serviceDate,
      departments: enriched,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/departments/:id
 * Returns details and live queue summary for a single department.
 */
async function getDepartmentById(req, res, next) {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return next(new ApiError(404, 'Department not found.'));
    }

    const serviceDate = getServiceDate();
    const enriched = await buildDepartmentSummary(department, serviceDate);

    return res.status(200).json({
      success: true,
      department: enriched,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/departments (Admin)
 */
async function createDepartment(req, res, next) {
  try {
    const { name, code, description, counters, defaultServiceMinutes, isActive } = req.body;

    const department = await Department.create({
      name,
      code,
      description: description || '',
      counters: counters && counters.length > 0 ? counters : ['Counter 1'],
      defaultServiceMinutes: defaultServiceMinutes ?? 5,
      isActive: isActive !== undefined ? isActive : true,
    });

    return res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      department,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/departments/:id (Admin)
 */
async function updateDepartment(req, res, next) {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return next(new ApiError(404, 'Department not found.'));
    }

    const updatable = ['name', 'code', 'description', 'counters', 'defaultServiceMinutes', 'isActive'];
    for (const key of updatable) {
      if (req.body[key] !== undefined) {
        department[key] = req.body[key];
      }
    }

    await department.save();

    return res.status(200).json({
      success: true,
      message: 'Department updated successfully.',
      department,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/departments/:id/status (Admin)
 */
async function toggleDepartmentStatus(req, res, next) {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return next(new ApiError(404, 'Department not found.'));
    }

    department.isActive = Boolean(req.body.isActive);
    await department.save();

    return res.status(200).json({
      success: true,
      message: `Department ${department.isActive ? 'activated' : 'deactivated'} successfully.`,
      department,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  toggleDepartmentStatus,
};

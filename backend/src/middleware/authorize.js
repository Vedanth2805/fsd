const ApiError = require('../utils/ApiError');

/**
 * Restricts route access to users whose role is in the allowed list.
 * @param {...string} allowedRoles
 */
function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'Access denied. You do not have permission to perform this action.'));
    }
    return next();
  };
}

/**
 * Ensures a staff user is assigned to the department specified in req.params[paramName].
 * @param {string} [paramName='departmentId']
 */
function requireAssignedDepartment(paramName = 'departmentId') {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    const departmentId = req.params[paramName];
    const assigned = (req.user.assignedDepartments || []).map((id) => id.toString());
    if (!assigned.includes(String(departmentId))) {
      return next(new ApiError(403, 'Access denied. You are not assigned to this department.'));
    }
    return next();
  };
}

module.exports = { authorizeRoles, requireAssignedDepartment };

const express = require('express');
const {
  listDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  toggleDepartmentStatus,
} = require('../controllers/departmentController');
const { protect, optionalAuth } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/authorize');
const validateRequest = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const {
  departmentIdValidator,
  createDepartmentValidator,
  updateDepartmentValidator,
  toggleDepartmentStatusValidator,
} = require('../validators/departmentValidators');

const router = express.Router();

router.get('/', optionalAuth, listDepartments);
router.get('/:id', departmentIdValidator, validateRequest, getDepartmentById);

router.post(
  '/',
  protect,
  authorizeRoles(ROLES.ADMIN),
  createDepartmentValidator,
  validateRequest,
  createDepartment
);
router.put(
  '/:id',
  protect,
  authorizeRoles(ROLES.ADMIN),
  updateDepartmentValidator,
  validateRequest,
  updateDepartment
);
router.patch(
  '/:id/status',
  protect,
  authorizeRoles(ROLES.ADMIN),
  toggleDepartmentStatusValidator,
  validateRequest,
  toggleDepartmentStatus
);

module.exports = router;

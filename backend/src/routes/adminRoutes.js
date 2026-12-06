const express = require('express');
const {
  getDashboard,
  listUsers,
  createStaff,
  updateStaff,
  searchTokens,
} = require('../controllers/adminController');
const {
  listDepartments,
  createDepartment,
  updateDepartment,
  toggleDepartmentStatus,
} = require('../controllers/departmentController');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/authorize');
const validateRequest = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const {
  createStaffValidator,
  updateStaffValidator,
  adminTokensQueryValidator,
} = require('../validators/adminValidators');
const {
  createDepartmentValidator,
  updateDepartmentValidator,
  toggleDepartmentStatusValidator,
} = require('../validators/departmentValidators');

const router = express.Router();

router.use(protect, authorizeRoles(ROLES.ADMIN));

router.get('/dashboard', getDashboard);
router.get('/users', listUsers);
router.post('/staff', createStaffValidator, validateRequest, createStaff);
router.patch('/staff/:id', updateStaffValidator, validateRequest, updateStaff);
router.get('/tokens', adminTokensQueryValidator, validateRequest, searchTokens);

// Hierarchical admin department aliases alongside /api/departments
router.get('/departments', listDepartments);
router.post('/departments', createDepartmentValidator, validateRequest, createDepartment);
router.put('/departments/:id', updateDepartmentValidator, validateRequest, updateDepartment);
router.patch('/departments/:id/status', toggleDepartmentStatusValidator, validateRequest, toggleDepartmentStatus);

module.exports = router;

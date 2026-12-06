const express = require('express');
const {
  getQueue,
  callNext,
  serveToken,
  markAbsent,
  getHistory,
} = require('../controllers/staffController');
const { protect } = require('../middleware/auth');
const { authorizeRoles, requireAssignedDepartment } = require('../middleware/authorize');
const validateRequest = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const {
  staffDepartmentParamValidator,
  staffTokenParamValidator,
} = require('../validators/staffValidators');

const router = express.Router();

router.use(protect, authorizeRoles(ROLES.STAFF));

router.get(
  '/queue/:departmentId',
  staffDepartmentParamValidator,
  validateRequest,
  requireAssignedDepartment('departmentId'),
  getQueue
);

router.post(
  '/queue/:departmentId/call-next',
  staffDepartmentParamValidator,
  validateRequest,
  requireAssignedDepartment('departmentId'),
  callNext
);

router.patch('/tokens/:id/served', staffTokenParamValidator, validateRequest, serveToken);
router.patch('/tokens/:id/absent', staffTokenParamValidator, validateRequest, markAbsent);

router.get(
  '/history/:departmentId',
  staffDepartmentParamValidator,
  validateRequest,
  requireAssignedDepartment('departmentId'),
  getHistory
);

module.exports = router;

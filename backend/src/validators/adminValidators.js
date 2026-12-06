const { body, param, query } = require('express-validator');
const { ROLES, TOKEN_STATUS } = require('../utils/constants');

const createStaffValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required.')
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required.')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be between 6 and 128 characters.'),
  body('role')
    .optional()
    .isIn([ROLES.STAFF, ROLES.ADMIN])
    .withMessage('Role must be STAFF or ADMIN.'),
  body('assignedDepartments')
    .optional()
    .isArray()
    .withMessage('assignedDepartments must be an array of department IDs.'),
  body('assignedDepartments.*')
    .optional()
    .isMongoId()
    .withMessage('Each assigned department must be a valid ID.'),
];

const updateStaffValidator = [
  param('id').isMongoId().withMessage('Invalid user ID.'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('role')
    .optional()
    .isIn(Object.values(ROLES))
    .withMessage('Invalid role.'),
  body('assignedDepartments')
    .optional()
    .isArray()
    .withMessage('assignedDepartments must be an array of department IDs.'),
  body('assignedDepartments.*')
    .optional()
    .isMongoId()
    .withMessage('Each assigned department must be a valid ID.'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean.'),
];

const adminTokensQueryValidator = [
  query('departmentId')
    .optional({ checkFalsy: true })
    .isMongoId()
    .withMessage('Invalid departmentId filter.'),
  query('status')
    .optional({ checkFalsy: true })
    .isIn(Object.values(TOKEN_STATUS))
    .withMessage('Invalid status filter.'),
  query('serviceDate')
    .optional({ checkFalsy: true })
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('serviceDate must be formatted as YYYY-MM-DD.'),
];

module.exports = {
  createStaffValidator,
  updateStaffValidator,
  adminTokensQueryValidator,
};

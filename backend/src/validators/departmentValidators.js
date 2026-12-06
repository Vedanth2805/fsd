const { body, param } = require('express-validator');

const departmentIdValidator = [
  param('id').isMongoId().withMessage('Invalid department ID.'),
];

const createDepartmentValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Department name is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Department name must be between 2 and 100 characters.'),
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Department code is required.')
    .isAlphanumeric()
    .withMessage('Department code must contain only letters and numbers.')
    .isLength({ min: 2, max: 10 })
    .withMessage('Department code must be between 2 and 10 characters.')
    .toUpperCase(),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters.'),
  body('counters')
    .optional()
    .isArray({ min: 1 })
    .withMessage('Counters must be a non-empty array of counter labels.'),
  body('counters.*')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Counter label cannot be empty.'),
  body('defaultServiceMinutes')
    .optional()
    .isFloat({ min: 1, max: 240 })
    .withMessage('Default service minutes must be between 1 and 240.')
    .toFloat(),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean.'),
];

const updateDepartmentValidator = [
  ...departmentIdValidator,
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Department name must be between 2 and 100 characters.'),
  body('code')
    .optional()
    .trim()
    .isAlphanumeric()
    .withMessage('Department code must contain only letters and numbers.')
    .isLength({ min: 2, max: 10 })
    .withMessage('Department code must be between 2 and 10 characters.')
    .toUpperCase(),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters.'),
  body('counters')
    .optional()
    .isArray({ min: 1 })
    .withMessage('Counters must be a non-empty array of counter labels.'),
  body('counters.*')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Counter label cannot be empty.'),
  body('defaultServiceMinutes')
    .optional()
    .isFloat({ min: 1, max: 240 })
    .withMessage('Default service minutes must be between 1 and 240.')
    .toFloat(),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean.'),
];

const toggleDepartmentStatusValidator = [
  ...departmentIdValidator,
  body('isActive')
    .isBoolean()
    .withMessage('isActive must be a boolean value.'),
];

module.exports = {
  departmentIdValidator,
  createDepartmentValidator,
  updateDepartmentValidator,
  toggleDepartmentStatusValidator,
};

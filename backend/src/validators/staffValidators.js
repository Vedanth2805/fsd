const { param } = require('express-validator');

const staffDepartmentParamValidator = [
  param('departmentId').isMongoId().withMessage('Invalid department ID.'),
];

const staffTokenParamValidator = [
  param('id').isMongoId().withMessage('Invalid token ID.'),
];

module.exports = { staffDepartmentParamValidator, staffTokenParamValidator };

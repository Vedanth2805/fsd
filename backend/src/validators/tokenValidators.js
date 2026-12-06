const { body, param } = require('express-validator');

const createTokenValidator = [
  body('departmentId')
    .notEmpty()
    .withMessage('Department ID is required.')
    .isMongoId()
    .withMessage('Invalid department ID.'),
];

const tokenIdValidator = [
  param('id').isMongoId().withMessage('Invalid token ID.'),
];

module.exports = { createTokenValidator, tokenIdValidator };

const express = require('express');
const {
  createToken,
  getMyTokens,
  getTokenById,
  getTokenStatus,
  cancelToken,
} = require('../controllers/tokenController');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/authorize');
const validateRequest = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const { createTokenValidator, tokenIdValidator } = require('../validators/tokenValidators');

const router = express.Router();

router.use(protect);

router.post('/', authorizeRoles(ROLES.VISITOR), createTokenValidator, validateRequest, createToken);
router.get('/my', authorizeRoles(ROLES.VISITOR), getMyTokens);
router.get('/:id', tokenIdValidator, validateRequest, getTokenById);
router.get('/:id/status', tokenIdValidator, validateRequest, getTokenStatus);
router.patch('/:id/cancel', authorizeRoles(ROLES.VISITOR), tokenIdValidator, validateRequest, cancelToken);

module.exports = router;

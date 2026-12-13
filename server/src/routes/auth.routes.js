const express = require('express');
const controller = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { loginRateLimit, signupRateLimit, passwordChangeRateLimit } = require('../middleware/authRateLimit');
const { validate } = require('../middleware/validate');
const authValidator = require('../validators/auth.validator');

const router = express.Router();

router.post('/signup', signupRateLimit, validate(authValidator.signup), controller.signup);
router.post('/login', loginRateLimit, controller.login);
router.get('/me', authenticate, controller.me);
router.post('/logout', authenticate, controller.logout);
router.patch('/password', authenticate, passwordChangeRateLimit, validate(authValidator.changePassword), controller.changePassword);

module.exports = router;

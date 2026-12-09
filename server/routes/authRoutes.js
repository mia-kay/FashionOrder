const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');

function createAuthLimiter(maxAttempts, message) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxAttempts,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });
}

const registerLimiter = createAuthLimiter(
  10,
  'Too many registration attempts from this network. Please try again later.'
);

const loginLimiter = createAuthLimiter(
  15,
  'Too many login attempts. Please wait a few minutes and try again.'
);

router.post('/register', registerLimiter, authController.register);
router.post('/login', loginLimiter, authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);

module.exports = router;
module.exports.registerLimiter = registerLimiter;
module.exports.loginLimiter = loginLimiter;

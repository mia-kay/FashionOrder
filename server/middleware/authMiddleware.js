const User = require('../models/User');
const { COOKIE_NAME, verifyAuthToken } = require('../utils/jwt');

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in to continue.',
      });
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Session expired or invalid. Please sign in again.',
      });
    }

    if (!payload?.sub) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in to continue.',
      });
    }

    const user = await User.findById(payload.sub)
      .select('_id name email createdAt')
      .lean();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Account not found. Please sign in again.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireAuth };

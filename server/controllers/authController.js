const bcrypt = require('bcryptjs');
const User = require('../models/User');
const {
  COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
  signAuthToken,
} = require('../utils/jwt');

const BCRYPT_ROUNDS = 10;
// Precomputed dummy hash to keep timing consistent when email is not found during login
const DUMMY_PASSWORD_HASH =
  '$2a$10$CwTycUXWue0Thq9StjUM0uJ8hX9N8M6xZ7F2yN3K5s6J1xX1l8eW2';

exports.register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};

    if (!name?.trim() || !email?.trim() || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Name, email address, and password are required.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    if (password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Password cannot exceed 128 characters.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).select('_id').lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    const token = signAuthToken(user._id);
    res.cookie(COOKIE_NAME, token, getAuthCookieOptions());

    return res.status(201).json({
      success: true,
      data: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email?.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email address and password are required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    const hashToCompare = user?.passwordHash || DUMMY_PASSWORD_HASH;
    const isMatch = await bcrypt.compare(password, hashToCompare);

    if (!user || !isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signAuthToken(user._id);
    res.cookie(COOKIE_NAME, token, getAuthCookieOptions());

    return res.json({
      success: true,
      data: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
};

exports.logout = (req, res) => {
  res.clearCookie(COOKIE_NAME, getClearCookieOptions());
  return res.json({
    success: true,
    message: 'Signed out successfully.',
  });
};

exports.me = (req, res) => {
  return res.json({
    success: true,
    data: req.user,
  });
};

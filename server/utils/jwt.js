const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const COOKIE_NAME = 'fashionorder_token';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

let devFallbackSecret = null;

function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) {
    return process.env.JWT_SECRET.trim();
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('CRITICAL: JWT_SECRET environment variable must be configured in production.');
  }

  if (!devFallbackSecret) {
    devFallbackSecret = crypto.randomBytes(32).toString('hex');
  }
  return devFallbackSecret;
}

function getAuthCookieOptions() {
  const isCrossSite = process.env.COOKIE_SAME_SITE === 'none';
  const isProd = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProd || isCrossSite,
    sameSite: isCrossSite ? 'none' : 'lax',
    path: '/',
    maxAge: TOKEN_TTL_MS,
  };
}

function getClearCookieOptions() {
  const { maxAge, ...rest } = getAuthCookieOptions();
  return rest;
}

function signAuthToken(userId) {
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ sub: String(userId) }, getJwtSecret(), { expiresIn });
}

function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

module.exports = {
  COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
  signAuthToken,
  verifyAuthToken,
};

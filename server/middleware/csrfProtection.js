const { COOKIE_NAME } = require('../utils/jwt');

const DEFAULT_DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const BLOCKED_FORM_CONTENT_TYPES = [
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
];

function getAllowedOrigins() {
  const configured = (process.env.CLIENT_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (process.env.NODE_ENV !== 'production') {
    return Array.from(new Set([...configured, ...DEFAULT_DEV_ORIGINS]));
  }

  return configured;
}

function isOriginAllowed(origin) {
  if (!origin) return false;
  const normalized = origin.trim().replace(/\/+$/, '');
  return getAllowedOrigins().includes(normalized);
}

function extractRefererOrigin(referer) {
  if (!referer) return '';
  try {
    return new URL(referer).origin;
  } catch {
    return '';
  }
}

function createCorsOptions() {
  return {
    origin(origin, callback) {
      // Allow same-origin/non-browser requests with no Origin header;
      // browser state-changing requests are additionally checked by csrfProtection.
      if (!origin || isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
  };
}

function csrfProtection(req, res, next) {
  if (!UNSAFE_METHODS.has(req.method)) {
    return next();
  }

  const contentType = (req.get('content-type') || '').toLowerCase();
  if (BLOCKED_FORM_CONTENT_TYPES.some((type) => contentType.startsWith(type))) {
    return res.status(403).json({
      success: false,
      message: 'Unsupported content type for state-changing request.',
    });
  }

  const origin = req.get('origin');
  const refererOrigin = extractRefererOrigin(req.get('referer'));
  const candidateOrigin = origin || refererOrigin;

  if (candidateOrigin) {
    if (!isOriginAllowed(candidateOrigin)) {
      return res.status(403).json({
        success: false,
        message: 'Cross-site request rejected: origin is not permitted.',
      });
    }
    return next();
  }

  // If no Origin/Referer is present on a cookie-authenticated mutation, require an explicit custom header
  if (req.cookies?.[COOKIE_NAME] && !req.get('x-requested-with')) {
    return res.status(403).json({
      success: false,
      message: 'Cross-site request protection check failed.',
    });
  }

  return next();
}

module.exports = {
  getAllowedOrigins,
  isOriginAllowed,
  createCorsOptions,
  csrfProtection,
};

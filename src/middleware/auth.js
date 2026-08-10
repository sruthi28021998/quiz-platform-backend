const { verifyAccessToken } = require('../utils/jwt');
const { ApiError } = require('../utils/apiError');
const db = require('../config/db');

// Verifies the JWT and attaches the current user to req.user
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : req.cookies?.accessToken;

    if (!token) {
      throw new ApiError(401, 'Authentication required. Please log in.');
    }

    const decoded = verifyAccessToken(token);

    const { rows } = await db.query(
      'SELECT id, name, email, role, status FROM users WHERE id = $1',
      [decoded.sub]
    );
    const user = rows[0];

    if (!user) {
      throw new ApiError(401, 'User no longer exists.');
    }
    if (user.status === 'INACTIVE') {
      throw new ApiError(403, 'This account has been deactivated.');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new ApiError(401, 'Session expired. Please log in again.'));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new ApiError(401, 'Invalid authentication token.'));
    }
    next(err);
  }
}

// Attaches req.user if a valid token is present, but never blocks the request
async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : req.cookies?.accessToken;

    if (!token) return next();

    const decoded = verifyAccessToken(token);
    const { rows } = await db.query(
      'SELECT id, name, email, role, status FROM users WHERE id = $1',
      [decoded.sub]
    );
    if (rows[0] && rows[0].status === 'ACTIVE') {
      req.user = rows[0];
    }
    next();
  } catch (err) {
    // Invalid/expired token on an optional route - just proceed unauthenticated
    next();
  }
}

// Restricts access to specific roles, e.g. requireRole('ADMIN')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action.'));
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, optionalAuth };
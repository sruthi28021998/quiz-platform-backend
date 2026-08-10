const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../config/db');
const { asyncHandler, ApiError } = require('../utils/apiError');
const { signAccessToken, signRefreshToken } = require('../utils/jwt');
const { sendEmail } = require('../utils/mailer');

const SALT_ROUNDS = 12;

function buildAuthResponse(user) {
  const payload = { sub: user.id, role: user.role };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
    },
  };
}

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
  if (existing.rows.length > 0) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const hashed = await bcrypt.hash(password, SALT_ROUNDS);

  const { rows } = await db.query(
    `INSERT INTO users (name, email, password, role, status)
     VALUES ($1, $2, $3, 'STUDENT', 'ACTIVE')
     RETURNING id, name, email, role, status`,
    [name, email.toLowerCase(), hashed]
  );

  const user = rows[0];
  res.status(201).json({ success: true, data: buildAuthResponse(user) });
});

// POST /api/auth/login  (shared by student + admin; role is whatever is stored)
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
  const user = rows[0];

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }
  if (user.status === 'INACTIVE') {
    throw new ApiError(403, 'This account has been deactivated. Contact an administrator.');
  }

  const match = await bcrypt.compare(password, user.password);
  if (!match) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  res.json({ success: true, data: buildAuthResponse(user) });
});

// POST /api/auth/admin/login - optionally restrict login endpoint to ADMIN role only
const adminLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const { rows } = await db.query('SELECT * FROM users WHERE email = $1 AND role = $2', [
    email.toLowerCase(),
    'ADMIN',
  ]);
  const user = rows[0];

  if (!user) {
    throw new ApiError(401, 'Invalid admin credentials.');
  }

  const match = await bcrypt.compare(password, user.password);
  if (!match) {
    throw new ApiError(401, 'Invalid admin credentials.');
  }

  res.json({ success: true, data: buildAuthResponse(user) });
});

// POST /api/auth/logout
const logout = asyncHandler(async (req, res) => {
  // Stateless JWT - logout is handled client-side by discarding tokens.
  // If you add a refresh-token table/blacklist later, invalidate it here.
  res.json({ success: true, message: 'Logged out successfully.' });
});

// POST /api/auth/forgot-password
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const { rows } = await db.query('SELECT id, name FROM users WHERE email = $1', [email.toLowerCase()]);
  const user = rows[0];

  // Always respond with success to avoid leaking which emails are registered
  if (!user) {
    return res.json({
      success: true,
      message: 'If an account with that email exists, a reset link has been sent.',
    });
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [user.id, tokenHash, expiresAt]
  );

  const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${rawToken}&uid=${user.id}`;

  await sendEmail({
    to: email,
    subject: 'Reset your Quiz Platform password',
    text: `Hi ${user.name}, click the link to reset your password: ${resetUrl} (expires in 1 hour)`,
  });

  res.json({
    success: true,
    message: 'If an account with that email exists, a reset link has been sent.',
  });
});

// POST /api/auth/reset-password
const resetPassword = asyncHandler(async (req, res) => {
  const { uid, token, newPassword } = req.body;

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const { rows } = await db.query(
    `SELECT * FROM password_reset_tokens
     WHERE user_id = $1 AND token_hash = $2 AND used = FALSE AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [uid, tokenHash]
  );
  const resetRecord = rows[0];

  if (!resetRecord) {
    throw new ApiError(400, 'This reset link is invalid or has expired.');
  }

  const hashed = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await db.query('UPDATE users SET password = $1 WHERE id = $2', [hashed, uid]);
  await db.query('UPDATE password_reset_tokens SET used = TRUE WHERE id = $1', [resetRecord.id]);

  res.json({ success: true, message: 'Password reset successfully. You can now log in.' });
});

// GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user });
});

module.exports = {
  register,
  login,
  adminLogin,
  logout,
  forgotPassword,
  resetPassword,
  getMe,
};
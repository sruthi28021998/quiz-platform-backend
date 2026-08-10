const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { asyncHandler, ApiError } = require('../utils/apiError');

// GET /api/users  (admin) - list students with search + pagination
const listUsers = asyncHandler(async (req, res) => {
  const { search = '', page = 1, limit = 20, status } = req.query;
  const offset = (Number(page) - 1) * Number(limit);

  const conditions = [`role = 'STUDENT'`];
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length})`);
  }
  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countResult = await db.query(`SELECT COUNT(*) FROM users ${whereClause}`, params);
  const total = Number(countResult.rows[0].count);

  params.push(Number(limit), offset);
  const { rows } = await db.query(
    `SELECT u.id, u.name, u.email, u.status, u.created_at,
            COUNT(a.id) FILTER (WHERE a.status IN ('PASSED','FAILED')) AS quizzes_attempted,
            ROUND(AVG(a.percentage) FILTER (WHERE a.status IN ('PASSED','FAILED')), 2) AS average_score,
            MAX(a.percentage) FILTER (WHERE a.status IN ('PASSED','FAILED')) AS highest_score
     FROM users u
     LEFT JOIN attempts a ON a.user_id = u.id
     ${whereClause}
     GROUP BY u.id
     ORDER BY u.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json({
    success: true,
    data: rows,
    pagination: { total, page: Number(page), limit: Number(limit) },
  });
});

// GET /api/users/:id  (admin) - student profile + history
const getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const userResult = await db.query(
    `SELECT id, name, email, role, status, created_at FROM users WHERE id = $1 AND role = 'STUDENT'`,
    [id]
  );
  const user = userResult.rows[0];
  if (!user) throw new ApiError(404, 'Student not found.');

  const historyResult = await db.query(
    `SELECT a.id, a.percentage, a.status, a.started_at, a.completed_at, q.title AS quiz_title
     FROM attempts a
     JOIN quizzes q ON q.id = a.quiz_id
     WHERE a.user_id = $1 AND a.status IN ('PASSED','FAILED')
     ORDER BY a.started_at DESC`,
    [id]
  );

  const statsResult = await db.query(
    `SELECT
        COUNT(*) FILTER (WHERE status IN ('PASSED','FAILED')) AS total_attempted,
        COUNT(*) FILTER (WHERE status = 'PASSED') AS total_passed,
        COUNT(*) FILTER (WHERE status = 'FAILED') AS total_failed,
        ROUND(AVG(percentage) FILTER (WHERE status IN ('PASSED','FAILED')), 2) AS average_score,
        MAX(percentage) FILTER (WHERE status IN ('PASSED','FAILED')) AS highest_score
     FROM attempts WHERE user_id = $1`,
    [id]
  );

  res.json({
    success: true,
    data: { ...user, stats: statsResult.rows[0], history: historyResult.rows },
  });
});

// PATCH /api/users/:id/status  (admin) - activate/deactivate
const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['ACTIVE', 'INACTIVE'].includes(status)) {
    throw new ApiError(400, 'Status must be ACTIVE or INACTIVE.');
  }

  const { rows } = await db.query(
    `UPDATE users SET status = $1 WHERE id = $2 AND role = 'STUDENT' RETURNING id, name, email, status`,
    [status, id]
  );

  if (!rows[0]) throw new ApiError(404, 'Student not found.');

  res.json({ success: true, data: rows[0] });
});

// PUT /api/users/:id (admin) - edit basic info
const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, email } = req.body;

  const { rows } = await db.query(
    `UPDATE users SET name = COALESCE($1, name), email = COALESCE($2, email)
     WHERE id = $3 AND role = 'STUDENT'
     RETURNING id, name, email, status`,
    [name, email ? email.toLowerCase() : null, id]
  );

  if (!rows[0]) throw new ApiError(404, 'Student not found.');

  res.json({ success: true, data: rows[0] });
});

// DELETE /api/users/:id (admin)
const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { rowCount } = await db.query(`DELETE FROM users WHERE id = $1 AND role = 'STUDENT'`, [id]);
  if (rowCount === 0) throw new ApiError(404, 'Student not found.');

  res.json({ success: true, message: 'Student account deleted.' });
});

// POST /api/users/admins (admin) - create another admin account securely
const createAdmin = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
  if (existing.rows.length > 0) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const hashed = await bcrypt.hash(password, 12);
  const { rows } = await db.query(
    `INSERT INTO users (name, email, password, role, status)
     VALUES ($1, $2, $3, 'ADMIN', 'ACTIVE') RETURNING id, name, email, role`,
    [name, email.toLowerCase(), hashed]
  );

  res.status(201).json({ success: true, data: rows[0] });
});

module.exports = {
  listUsers,
  getUserById,
  updateUserStatus,
  updateUser,
  deleteUser,
  createAdmin,
};
const db = require('../config/db');
const { asyncHandler, ApiError } = require('../utils/apiError');

// GET /api/quizzes - public listing (students see only published; admin sees all via ?all=true)
const listQuizzes = asyncHandler(async (req, res) => {
  const {
    search = '',
    category,
    difficulty,
    sort = 'recent', // recent | popularity
    page = 1,
    limit = 12,
  } = req.query;

  const isAdminAll = req.query.all === 'true' && req.user?.role === 'ADMIN';
  const offset = (Number(page) - 1) * Number(limit);

  const conditions = [];
  const params = [];

  if (!isAdminAll) {
    conditions.push(`q.status = 'PUBLISHED'`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(`q.title ILIKE $${params.length}`);
  }
  if (category) {
    params.push(category);
    conditions.push(`q.category_id = $${params.length}`);
  }
  if (difficulty) {
    params.push(difficulty);
    conditions.push(`q.difficulty = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderClause =
    sort === 'popularity' ? 'ORDER BY attempt_count DESC' : 'ORDER BY q.created_at DESC';

  const countResult = await db.query(`SELECT COUNT(*) FROM quizzes q ${whereClause}`, params);
  const total = Number(countResult.rows[0].count);

  params.push(Number(limit), offset);
  const { rows } = await db.query(
    `SELECT q.id, q.title, q.description, q.difficulty, q.duration_minutes, q.passing_score,
            q.max_attempts, q.status, q.thumbnail_url, q.created_at,
            c.id AS category_id, c.name AS category_name,
            COUNT(DISTINCT que.id) AS question_count,
            COUNT(DISTINCT a.id) AS attempt_count
     FROM quizzes q
     LEFT JOIN categories c ON c.id = q.category_id
     LEFT JOIN questions que ON que.quiz_id = q.id
     LEFT JOIN attempts a ON a.quiz_id = q.id AND a.status IN ('PASSED','FAILED')
     ${whereClause}
     GROUP BY q.id, c.id
     ${orderClause}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json({ success: true, data: rows, pagination: { total, page: Number(page), limit: Number(limit) } });
});

// GET /api/quizzes/:id - quiz details (no correct answers exposed)
const getQuizById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { rows } = await db.query(
    `SELECT q.*, c.name AS category_name,
            COUNT(que.id) AS question_count
     FROM quizzes q
     LEFT JOIN categories c ON c.id = q.category_id
     LEFT JOIN questions que ON que.quiz_id = q.id
     WHERE q.id = $1
     GROUP BY q.id, c.name`,
    [id]
  );
  const quiz = rows[0];
  if (!quiz) throw new ApiError(404, 'Quiz not found.');

  if (quiz.status !== 'PUBLISHED' && req.user?.role !== 'ADMIN') {
    throw new ApiError(403, 'This quiz is not currently available.');
  }

  // If a student is logged in, tell them how many attempts they've used
  let attemptsUsed = 0;
  if (req.user && req.user.role === 'STUDENT') {
    const attemptCount = await db.query(
      `SELECT COUNT(*) FROM attempts WHERE quiz_id = $1 AND user_id = $2 AND status IN ('PASSED','FAILED')`,
      [id, req.user.id]
    );
    attemptsUsed = Number(attemptCount.rows[0].count);
  }

  res.json({ success: true, data: { ...quiz, attempts_used: attemptsUsed } });
});

// POST /api/quizzes (admin)
const createQuiz = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    category_id,
    difficulty,
    duration_minutes,
    passing_score,
    max_attempts,
    thumbnail_url,
    status,
    questions_per_attempt,
  } = req.body;

  const { rows } = await db.query(
    `INSERT INTO quizzes
      (title, description, category_id, difficulty, duration_minutes, passing_score, max_attempts, thumbnail_url, status, created_by, questions_per_attempt)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING *`,
    [
      title,
      description || null,
      category_id || null,
      difficulty || 'BEGINNER',
      duration_minutes,
      passing_score || 60,
      max_attempts || 1,
      thumbnail_url || null,
      status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
      req.user.id,
      questions_per_attempt || 10,
    ]
  );

  res.status(201).json({ success: true, data: rows[0] });
});

// PUT /api/quizzes/:id (admin)
const updateQuiz = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    title,
    description,
    category_id,
    difficulty,
    duration_minutes,
    passing_score,
    max_attempts,
    thumbnail_url,
    questions_per_attempt,
  } = req.body;

  const { rows } = await db.query(
    `UPDATE quizzes SET
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        category_id = COALESCE($3, category_id),
        difficulty = COALESCE($4, difficulty),
        duration_minutes = COALESCE($5, duration_minutes),
        passing_score = COALESCE($6, passing_score),
        max_attempts = COALESCE($7, max_attempts),
        thumbnail_url = COALESCE($8, thumbnail_url),
        questions_per_attempt = COALESCE($9, questions_per_attempt)
     WHERE id = $10
     RETURNING *`,
    [title, description, category_id, difficulty, duration_minutes, passing_score, max_attempts, thumbnail_url, questions_per_attempt, id]
  );

  if (!rows[0]) throw new ApiError(404, 'Quiz not found.');
  res.json({ success: true, data: rows[0] });
});

// PATCH /api/quizzes/:id/publish (admin)
const setQuizStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['DRAFT', 'PUBLISHED', 'UNPUBLISHED'].includes(status)) {
    throw new ApiError(400, 'Invalid status value.');
  }

  if (status === 'PUBLISHED') {
    const questionCount = await db.query('SELECT COUNT(*) FROM questions WHERE quiz_id = $1', [id]);
    if (Number(questionCount.rows[0].count) === 0) {
      throw new ApiError(400, 'Cannot publish a quiz with no questions.');
    }
  }

  const { rows } = await db.query('UPDATE quizzes SET status = $1 WHERE id = $2 RETURNING *', [status, id]);
  if (!rows[0]) throw new ApiError(404, 'Quiz not found.');

  res.json({ success: true, data: rows[0] });
});

// DELETE /api/quizzes/:id (admin)
const deleteQuiz = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { rowCount } = await db.query('DELETE FROM quizzes WHERE id = $1', [id]);
  if (rowCount === 0) throw new ApiError(404, 'Quiz not found.');
  res.json({ success: true, message: 'Quiz deleted.' });
});

module.exports = {
  listQuizzes,
  getQuizById,
  createQuiz,
  updateQuiz,
  setQuizStatus,
  deleteQuiz,
};
const db = require('../config/db');
const { asyncHandler, ApiError } = require('../utils/apiError');

// GET /api/admin/dashboard - top-level stats
const getDashboardStats = asyncHandler(async (req, res) => {
  const [students, quizzes, questions, attempts] = await Promise.all([
    db.query(`SELECT COUNT(*) FROM users WHERE role = 'STUDENT'`),
    db.query(
      `SELECT
         COUNT(*) AS total,
         COUNT(*) FILTER (WHERE status = 'PUBLISHED') AS published,
         COUNT(*) FILTER (WHERE status = 'DRAFT') AS draft
       FROM quizzes`
    ),
    db.query(`SELECT COUNT(*) FROM questions`),
    db.query(
      `SELECT
         COUNT(*) FILTER (WHERE status IN ('PASSED','FAILED')) AS total,
         ROUND(AVG(percentage) FILTER (WHERE status IN ('PASSED','FAILED')), 2) AS average_score,
         COUNT(*) FILTER (WHERE status = 'PASSED') AS passed,
         COUNT(*) FILTER (WHERE status = 'FAILED') AS failed
       FROM attempts`
    ),
  ]);

  res.json({
    success: true,
    data: {
      total_students: Number(students.rows[0].count),
      total_quizzes: Number(quizzes.rows[0].total),
      published_quizzes: Number(quizzes.rows[0].published),
      draft_quizzes: Number(quizzes.rows[0].draft),
      total_questions: Number(questions.rows[0].count),
      total_attempts: Number(attempts.rows[0].total),
      average_score: attempts.rows[0].average_score || 0,
      total_passed: Number(attempts.rows[0].passed),
      total_failed: Number(attempts.rows[0].failed),
    },
  });
});

// GET /api/admin/analytics - chart data
const getAnalytics = asyncHandler(async (req, res) => {
  const [attemptsOverTime, registrations, popularQuizzes, popularCategories, passFailRatio, avgScoreByQuiz] =
    await Promise.all([
      db.query(
        `SELECT DATE(started_at) AS date, COUNT(*) AS count
         FROM attempts WHERE started_at > NOW() - INTERVAL '30 days'
         GROUP BY DATE(started_at) ORDER BY date ASC`
      ),
      db.query(
        `SELECT DATE(created_at) AS date, COUNT(*) AS count
         FROM users WHERE role = 'STUDENT' AND created_at > NOW() - INTERVAL '30 days'
         GROUP BY DATE(created_at) ORDER BY date ASC`
      ),
      db.query(
        `SELECT q.title, COUNT(a.id) AS attempt_count
         FROM quizzes q LEFT JOIN attempts a ON a.quiz_id = q.id AND a.status IN ('PASSED','FAILED')
         GROUP BY q.id ORDER BY attempt_count DESC LIMIT 5`
      ),
      db.query(
        `SELECT c.name, COUNT(a.id) AS attempt_count
         FROM categories c
         LEFT JOIN quizzes q ON q.category_id = c.id
         LEFT JOIN attempts a ON a.quiz_id = q.id AND a.status IN ('PASSED','FAILED')
         GROUP BY c.id ORDER BY attempt_count DESC LIMIT 5`
      ),
      db.query(
        `SELECT
           COUNT(*) FILTER (WHERE status = 'PASSED') AS passed,
           COUNT(*) FILTER (WHERE status = 'FAILED') AS failed
         FROM attempts`
      ),
      db.query(
        `SELECT q.title, ROUND(AVG(a.percentage), 2) AS avg_score
         FROM quizzes q JOIN attempts a ON a.quiz_id = q.id AND a.status IN ('PASSED','FAILED')
         GROUP BY q.id ORDER BY avg_score DESC LIMIT 10`
      ),
    ]);

  res.json({
    success: true,
    data: {
      attempts_over_time: attemptsOverTime.rows,
      registrations_over_time: registrations.rows,
      most_popular_quizzes: popularQuizzes.rows,
      most_popular_categories: popularCategories.rows,
      pass_fail_ratio: passFailRatio.rows[0],
      average_scores_by_quiz: avgScoreByQuiz.rows,
    },
  });
});

// GET /api/admin/attempts - view all attempts across the platform
const listAllAttempts = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, quiz_id, user_id } = req.query;
  const offset = (Number(page) - 1) * Number(limit);

  const conditions = [`a.status IN ('PASSED','FAILED')`];
  const params = [];

  if (quiz_id) {
    params.push(quiz_id);
    conditions.push(`a.quiz_id = $${params.length}`);
  }
  if (user_id) {
    params.push(user_id);
    conditions.push(`a.user_id = $${params.length}`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const countResult = await db.query(`SELECT COUNT(*) FROM attempts a ${whereClause}`, params);

  params.push(Number(limit), offset);
  const { rows } = await db.query(
    `SELECT a.id, a.percentage, a.status, a.started_at, a.completed_at,
            u.name AS student_name, u.email AS student_email,
            q.title AS quiz_title
     FROM attempts a
     JOIN users u ON u.id = a.user_id
     JOIN quizzes q ON q.id = a.quiz_id
     ${whereClause}
     ORDER BY a.completed_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json({
    success: true,
    data: rows,
    pagination: { total: Number(countResult.rows[0].count), page: Number(page), limit: Number(limit) },
  });
});

module.exports = { getDashboardStats, getAnalytics, listAllAttempts };
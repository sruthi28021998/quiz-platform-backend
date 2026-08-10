const db = require('../config/db');
const { asyncHandler } = require('../utils/apiError');

// GET /api/student/dashboard
const getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const statsResult = await db.query(
    `SELECT
        COUNT(*) FILTER (WHERE status IN ('PASSED','FAILED')) AS total_attempted,
        COUNT(*) FILTER (WHERE status = 'PASSED') AS total_passed,
        COUNT(*) FILTER (WHERE status = 'FAILED') AS total_failed,
        ROUND(AVG(percentage) FILTER (WHERE status IN ('PASSED','FAILED')), 2) AS average_score,
        MAX(percentage) FILTER (WHERE status IN ('PASSED','FAILED')) AS highest_score,
        COALESCE(SUM(correct_answers + incorrect_answers + unanswered) FILTER (WHERE status IN ('PASSED','FAILED')), 0) AS total_questions_answered
     FROM attempts WHERE user_id = $1`,
    [userId]
  );

  const recentResult = await db.query(
    `SELECT a.id, a.percentage, a.status, a.completed_at, q.title AS quiz_title
     FROM attempts a JOIN quizzes q ON q.id = a.quiz_id
     WHERE a.user_id = $1 AND a.status IN ('PASSED','FAILED')
     ORDER BY a.completed_at DESC LIMIT 5`,
    [userId]
  );

  const progressResult = await db.query(
    `SELECT DATE(completed_at) AS date, ROUND(AVG(percentage), 2) AS avg_score
     FROM attempts
     WHERE user_id = $1 AND status IN ('PASSED','FAILED') AND completed_at > NOW() - INTERVAL '30 days'
     GROUP BY DATE(completed_at) ORDER BY date ASC`,
    [userId]
  );

  res.json({
    success: true,
    data: {
      stats: statsResult.rows[0],
      recent_attempts: recentResult.rows,
      score_trend: progressResult.rows,
    },
  });
});

module.exports = { getDashboard };
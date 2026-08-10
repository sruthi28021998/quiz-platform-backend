const db = require('../config/db');
const { asyncHandler } = require('../utils/apiError');

// GET /api/leaderboard?scope=overall|category|monthly|weekly&category_id=&rank_by=average|highest|count
const getLeaderboard = asyncHandler(async (req, res) => {
  const { scope = 'overall', category_id, rank_by = 'average', limit = 20 } = req.query;

  const conditions = [`a.status IN ('PASSED','FAILED')`];
  const params = [];

  if (scope === 'monthly') {
    conditions.push(`a.completed_at > NOW() - INTERVAL '30 days'`);
  } else if (scope === 'weekly') {
    conditions.push(`a.completed_at > NOW() - INTERVAL '7 days'`);
  }

  if (scope === 'category' && category_id) {
    params.push(category_id);
    conditions.push(`q.category_id = $${params.length}`);
  }

  const orderBy =
    rank_by === 'highest'
      ? 'highest_score DESC'
      : rank_by === 'count'
      ? 'quizzes_completed DESC'
      : 'average_score DESC';

  params.push(Number(limit));

  const { rows } = await db.query(
    `SELECT u.id AS student_id, u.name AS student_name,
            ROUND(AVG(a.percentage), 2) AS average_score,
            MAX(a.percentage) AS highest_score,
            COUNT(a.id) AS quizzes_completed
     FROM attempts a
     JOIN users u ON u.id = a.user_id
     JOIN quizzes q ON q.id = a.quiz_id
     WHERE ${conditions.join(' AND ')}
     GROUP BY u.id
     ORDER BY ${orderBy}
     LIMIT $${params.length}`,
    params
  );

  const ranked = rows.map((row, index) => ({ rank: index + 1, ...row }));
  res.json({ success: true, data: ranked });
});

module.exports = { getLeaderboard };
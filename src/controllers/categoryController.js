const db = require('../config/db');
const { asyncHandler, ApiError } = require('../utils/apiError');

// GET /api/categories (public - students need this for filters too)
const listCategories = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT c.*, COUNT(q.id) FILTER (WHERE q.status = 'PUBLISHED') AS published_quiz_count
     FROM categories c
     LEFT JOIN quizzes q ON q.category_id = c.id
     GROUP BY c.id
     ORDER BY c.name ASC`
  );
  res.json({ success: true, data: rows });
});

// GET /api/categories/:id/quizzes
const getCategoryQuizzes = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { rows } = await db.query(
    `SELECT id, title, difficulty, duration_minutes, status FROM quizzes WHERE category_id = $1 ORDER BY created_at DESC`,
    [id]
  );
  res.json({ success: true, data: rows });
});

// POST /api/categories (admin)
const createCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  const existing = await db.query('SELECT id FROM categories WHERE name = $1', [name]);
  if (existing.rows.length > 0) {
    throw new ApiError(409, 'A category with this name already exists.');
  }

  const { rows } = await db.query(
    'INSERT INTO categories (name, description) VALUES ($1, $2) RETURNING *',
    [name, description || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

// PUT /api/categories/:id (admin)
const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;

  const { rows } = await db.query(
    `UPDATE categories SET name = COALESCE($1, name), description = COALESCE($2, description)
     WHERE id = $3 RETURNING *`,
    [name, description, id]
  );
  if (!rows[0]) throw new ApiError(404, 'Category not found.');

  res.json({ success: true, data: rows[0] });
});

// DELETE /api/categories/:id (admin)
const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { rowCount } = await db.query('DELETE FROM categories WHERE id = $1', [id]);
  if (rowCount === 0) throw new ApiError(404, 'Category not found.');
  res.json({ success: true, message: 'Category deleted.' });
});

module.exports = {
  listCategories,
  getCategoryQuizzes,
  createCategory,
  updateCategory,
  deleteCategory,
};
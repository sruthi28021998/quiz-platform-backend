const db = require('../config/db');
const { asyncHandler, ApiError } = require('../utils/apiError');

function validateOptionsForType(options, questionType) {
  if (!Array.isArray(options) || options.length < 2) {
    throw new ApiError(400, 'A question needs at least 2 options.');
  }
  const correctCount = options.filter((o) => o.is_correct).length;

  if (questionType === 'MULTIPLE') {
    if (correctCount < 2) {
      throw new ApiError(400, 'A "select multiple" question needs at least 2 correct options marked.');
    }
  } else {
    if (correctCount !== 1) {
      throw new ApiError(400, 'A single-answer question must have exactly one correct option.');
    }
  }
}

// GET /api/quizzes/:quizId/questions (admin) - full details including correct answers
const listQuestionsAdmin = asyncHandler(async (req, res) => {
  const { quizId } = req.params;

  const { rows: questions } = await db.query(
    `SELECT * FROM questions WHERE quiz_id = $1 ORDER BY order_index ASC, created_at ASC`,
    [quizId]
  );

  const questionIds = questions.map((q) => q.id);
  let optionsByQuestion = {};

  if (questionIds.length > 0) {
    const { rows: options } = await db.query(
      `SELECT * FROM options WHERE question_id = ANY($1::uuid[]) ORDER BY order_index ASC`,
      [questionIds]
    );
    optionsByQuestion = options.reduce((acc, opt) => {
      acc[opt.question_id] = acc[opt.question_id] || [];
      acc[opt.question_id].push(opt);
      return acc;
    }, {});
  }

  const data = questions.map((q) => ({ ...q, options: optionsByQuestion[q.id] || [] }));
  res.json({ success: true, data });
});

// POST /api/quizzes/:quizId/questions (admin)
const createQuestion = asyncHandler(async (req, res) => {
  const { quizId } = req.params;
  const { question_text, marks, negative_marks, explanation, difficulty, order_index, options, question_type } = req.body;

  const questionType = question_type === 'MULTIPLE' ? 'MULTIPLE' : 'SINGLE';
  validateOptionsForType(options, questionType);

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const quizCheck = await client.query('SELECT id FROM quizzes WHERE id = $1', [quizId]);
    if (quizCheck.rows.length === 0) throw new ApiError(404, 'Quiz not found.');

    const questionResult = await client.query(
      `INSERT INTO questions (quiz_id, question_text, marks, negative_marks, explanation, difficulty, order_index, question_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [quizId, question_text, marks || 1, negative_marks || 0, explanation || null, difficulty || 'BEGINNER', order_index || 0, questionType]
    );
    const question = questionResult.rows[0];

    const insertedOptions = [];
    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      const optResult = await client.query(
        `INSERT INTO options (question_id, option_text, is_correct, order_index)
         VALUES ($1,$2,$3,$4) RETURNING *`,
        [question.id, opt.option_text, !!opt.is_correct, i]
      );
      insertedOptions.push(optResult.rows[0]);
    }

    await client.query('COMMIT');
    res.status(201).json({ success: true, data: { ...question, options: insertedOptions } });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// PUT /api/questions/:id (admin) - updates question text/meta and replaces options
const updateQuestion = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { question_text, marks, negative_marks, explanation, difficulty, order_index, options, question_type } = req.body;

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const existingQuestion = await client.query('SELECT question_type FROM questions WHERE id = $1', [id]);
    if (existingQuestion.rows.length === 0) throw new ApiError(404, 'Question not found.');

    const questionType = question_type
      ? (question_type === 'MULTIPLE' ? 'MULTIPLE' : 'SINGLE')
      : existingQuestion.rows[0].question_type;

    const questionResult = await client.query(
      `UPDATE questions SET
         question_text = COALESCE($1, question_text),
         marks = COALESCE($2, marks),
         negative_marks = COALESCE($3, negative_marks),
         explanation = COALESCE($4, explanation),
         difficulty = COALESCE($5, difficulty),
         order_index = COALESCE($6, order_index),
         question_type = $7
       WHERE id = $8 RETURNING *`,
      [question_text, marks, negative_marks, explanation, difficulty, order_index, questionType, id]
    );
    const question = questionResult.rows[0];

    let finalOptions = [];
    if (Array.isArray(options)) {
      validateOptionsForType(options, questionType);
      await client.query('DELETE FROM options WHERE question_id = $1', [id]);
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        const optResult = await client.query(
          `INSERT INTO options (question_id, option_text, is_correct, order_index)
           VALUES ($1,$2,$3,$4) RETURNING *`,
          [id, opt.option_text, !!opt.is_correct, i]
        );
        finalOptions.push(optResult.rows[0]);
      }
    } else {
      const existing = await client.query('SELECT * FROM options WHERE question_id = $1 ORDER BY order_index', [id]);
      finalOptions = existing.rows;
    }

    await client.query('COMMIT');
    res.json({ success: true, data: { ...question, options: finalOptions } });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// DELETE /api/questions/:id (admin)
const deleteQuestion = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { rowCount } = await db.query('DELETE FROM questions WHERE id = $1', [id]);
  if (rowCount === 0) throw new ApiError(404, 'Question not found.');
  res.json({ success: true, message: 'Question deleted.' });
});

module.exports = {
  listQuestionsAdmin,
  createQuestion,
  updateQuestion,
  deleteQuestion,
};
const db = require('../config/db');
const { asyncHandler, ApiError } = require('../utils/apiError');
const { seededShuffle } = require('../utils/shuffle');

// Returns the exact ordered list of question ids that belong to a given attempt.
// Deterministic from attempt.id, so calling this again for the SAME attempt (on
// resume, on submit, on review) always returns the same subset in the same order -
// but a DIFFERENT attempt (different id) will very likely get a different subset/order,
// since it's drawn from the quiz's full question bank.
async function getAttemptQuestionIds(attemptId, quizId, questionsPerAttempt) {
  const { rows } = await db.query(
    'SELECT id FROM questions WHERE quiz_id = $1 ORDER BY id ASC',
    [quizId]
  );
  const allIds = rows.map((r) => r.id);
  const shuffled = seededShuffle(allIds, attemptId);
  const count = Math.min(questionsPerAttempt || allIds.length, allIds.length);
  return shuffled.slice(0, count);
}

// POST /api/quizzes/:quizId/start (student)
const startAttempt = asyncHandler(async (req, res) => {
  const { quizId } = req.params;
  const userId = req.user.id;

  const quizResult = await db.query('SELECT * FROM quizzes WHERE id = $1', [quizId]);
  const quiz = quizResult.rows[0];
  if (!quiz) throw new ApiError(404, 'Quiz not found.');
  if (quiz.status !== 'PUBLISHED') throw new ApiError(403, 'This quiz is not available.');

  const inProgress = await db.query(
    `SELECT * FROM attempts WHERE quiz_id = $1 AND user_id = $2 AND status = 'IN_PROGRESS' AND expires_at > NOW()`,
    [quizId, userId]
  );
  if (inProgress.rows.length > 0) {
    return res.json({ success: true, data: await buildAttemptStartPayload(inProgress.rows[0], quiz) });
  }

  const completedCount = await db.query(
    `SELECT COUNT(*) FROM attempts WHERE quiz_id = $1 AND user_id = $2 AND status IN ('PASSED','FAILED','EXPIRED')`,
    [quizId, userId]
  );
  if (Number(completedCount.rows[0].count) >= quiz.max_attempts) {
    throw new ApiError(403, 'You have used all allowed attempts for this quiz.');
  }

  const questionCountResult = await db.query('SELECT COUNT(*) FROM questions WHERE quiz_id = $1', [quizId]);
  if (Number(questionCountResult.rows[0].count) === 0) {
    throw new ApiError(400, 'This quiz has no questions yet.');
  }

  const expiresAt = new Date(Date.now() + quiz.duration_minutes * 60 * 1000);

  const { rows } = await db.query(
    `INSERT INTO attempts (quiz_id, user_id, status, expires_at)
     VALUES ($1, $2, 'IN_PROGRESS', $3) RETURNING *`,
    [quizId, userId, expiresAt]
  );

  res.status(201).json({ success: true, data: await buildAttemptStartPayload(rows[0], quiz) });
});

// Helper: assemble this attempt's randomly-selected questions (without correct answers),
// each with their options in a per-attempt shuffled order, + timer info.
async function buildAttemptStartPayload(attempt, quiz) {
  const questionIds = await getAttemptQuestionIds(attempt.id, quiz.id, quiz.questions_per_attempt);

  const { rows: questionRows } = await db.query(
    `SELECT id, question_text, marks, question_type FROM questions WHERE id = ANY($1::uuid[])`,
    [questionIds]
  );
  const questionById = questionRows.reduce((acc, q) => {
    acc[q.id] = q;
    return acc;
  }, {});

  const { rows: optionRows } = await db.query(
    `SELECT id, question_id, option_text FROM options WHERE question_id = ANY($1::uuid[])`,
    [questionIds]
  );
  const optionsByQuestion = optionRows.reduce((acc, opt) => {
    acc[opt.question_id] = acc[opt.question_id] || [];
    acc[opt.question_id].push(opt);
    return acc;
  }, {});

  const { rows: savedAnswers } = await db.query(
    'SELECT question_id, selected_option_ids FROM answers WHERE attempt_id = $1',
    [attempt.id]
  );
  const savedByQuestion = savedAnswers.reduce((acc, a) => {
    acc[a.question_id] = a.selected_option_ids || [];
    return acc;
  }, {});

  return {
    attempt_id: attempt.id,
    quiz_title: quiz.title,
    expires_at: attempt.expires_at,
    server_time: new Date().toISOString(),
    questions: questionIds.map((qId) => {
      const q = questionById[qId];
      const shuffledOptions = seededShuffle(optionsByQuestion[qId] || [], `${attempt.id}:${qId}`);
      return {
        id: q.id,
        question_text: q.question_text,
        marks: q.marks,
        question_type: q.question_type, // 'SINGLE' or 'MULTIPLE'
        options: shuffledOptions.map((o) => ({ id: o.id, option_text: o.option_text })),
        selected_option_ids: savedByQuestion[qId] || [],
      };
    }),
  };
}

// PUT /api/attempts/:id/answer (student) - save/update the selection(s) for one question
const saveAnswer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { question_id, selected_option_ids } = req.body;
  const userId = req.user.id;

  if (!Array.isArray(selected_option_ids) || selected_option_ids.length === 0) {
    throw new ApiError(400, 'At least one option must be selected.');
  }

  const attemptResult = await db.query('SELECT * FROM attempts WHERE id = $1 AND user_id = $2', [id, userId]);
  const attempt = attemptResult.rows[0];
  if (!attempt) throw new ApiError(404, 'Attempt not found.');
  if (attempt.status !== 'IN_PROGRESS') throw new ApiError(400, 'This attempt is no longer active.');
  if (new Date(attempt.expires_at) < new Date()) throw new ApiError(400, 'Time is up for this attempt.');

  const quizResult = await db.query('SELECT questions_per_attempt FROM quizzes WHERE id = $1', [attempt.quiz_id]);
  const attemptQuestionIds = await getAttemptQuestionIds(
    attempt.id,
    attempt.quiz_id,
    quizResult.rows[0]?.questions_per_attempt
  );
  if (!attemptQuestionIds.includes(question_id)) {
    throw new ApiError(400, 'This question is not part of this attempt.');
  }

  const questionResult = await db.query('SELECT question_type FROM questions WHERE id = $1', [question_id]);
  const questionType = questionResult.rows[0]?.question_type || 'SINGLE';
  if (questionType === 'SINGLE' && selected_option_ids.length > 1) {
    throw new ApiError(400, 'Only one option can be selected for this question.');
  }

  // Validate every selected option actually belongs to this question
  const optionCheck = await db.query(
    `SELECT id FROM options WHERE id = ANY($1::uuid[]) AND question_id = $2`,
    [selected_option_ids, question_id]
  );
  if (optionCheck.rows.length !== selected_option_ids.length) {
    throw new ApiError(400, 'Invalid option(s) for this question.');
  }

  await db.query(
    `INSERT INTO answers (attempt_id, question_id, selected_option_ids)
     VALUES ($1, $2, $3)
     ON CONFLICT (attempt_id, question_id)
     DO UPDATE SET selected_option_ids = EXCLUDED.selected_option_ids`,
    [id, question_id, selected_option_ids]
  );

  res.json({ success: true, message: 'Answer saved.' });
});

// POST /api/quizzes/submit (student) - backend computes everything
const submitAttempt = asyncHandler(async (req, res) => {
  const { attempt_id } = req.body;
  const userId = req.user.id;

  const attemptResult = await db.query('SELECT * FROM attempts WHERE id = $1 AND user_id = $2', [
    attempt_id,
    userId,
  ]);
  const attempt = attemptResult.rows[0];
  if (!attempt) throw new ApiError(404, 'Attempt not found.');
  if (attempt.status !== 'IN_PROGRESS') {
    throw new ApiError(400, 'This attempt has already been submitted.');
  }

  const quizResult = await db.query('SELECT * FROM quizzes WHERE id = $1', [attempt.quiz_id]);
  const quiz = quizResult.rows[0];

  const result = await scoreAndFinalizeAttempt(attempt, quiz);
  res.json({ success: true, data: result });
});

function sameOptionSet(a, b) {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((id) => setB.has(id));
}

// Core backend scoring logic - never trusts frontend-submitted scores.
// Only scores the specific subset of questions that was actually presented
// for THIS attempt. A question is correct only if the selected option(s)
// exactly match the full set of correct option(s) - no partial credit for
// getting "some but not all" of a multi-select question right.
async function scoreAndFinalizeAttempt(attempt, quiz) {
  const questionIds = await getAttemptQuestionIds(attempt.id, quiz.id, quiz.questions_per_attempt);

  const { rows: questions } = await db.query(
    `SELECT q.id, q.marks, q.negative_marks,
            ARRAY(SELECT o.id FROM options o WHERE o.question_id = q.id AND o.is_correct = TRUE) AS correct_option_ids
     FROM questions q WHERE q.id = ANY($1::uuid[])`,
    [questionIds]
  );

  const { rows: answers } = await db.query('SELECT * FROM answers WHERE attempt_id = $1', [attempt.id]);
  const answerByQuestion = answers.reduce((acc, a) => {
    acc[a.question_id] = a;
    return acc;
  }, {});

  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let totalMarks = 0;
  let obtainedMarks = 0;

  for (const q of questions) {
    totalMarks += Number(q.marks);
    const answer = answerByQuestion[q.id];
    const selected = answer?.selected_option_ids || [];

    if (selected.length === 0) {
      unansweredCount += 1;
      continue;
    }

    const isCorrect = sameOptionSet(selected, q.correct_option_ids || []);

    if (answer) {
      await db.query('UPDATE answers SET is_correct = $1 WHERE id = $2', [isCorrect, answer.id]);
    }

    if (isCorrect) {
      correctCount += 1;
      obtainedMarks += Number(q.marks);
    } else {
      incorrectCount += 1;
      obtainedMarks -= Number(q.negative_marks || 0);
    }
  }

  obtainedMarks = Math.max(0, obtainedMarks);
  const percentage = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0;

  const wasTimeUp = new Date(attempt.expires_at) < new Date();
  const startedAt = new Date(attempt.started_at);
  const completedAt = wasTimeUp ? new Date(attempt.expires_at) : new Date();
  const timeTakenSeconds = Math.round((completedAt - startedAt) / 1000);

  const status = percentage >= Number(quiz.passing_score) ? 'PASSED' : 'FAILED';

  const { rows } = await db.query(
    `UPDATE attempts SET
        total_marks = $1, obtained_marks = $2, percentage = $3,
        correct_answers = $4, incorrect_answers = $5, unanswered = $6,
        time_taken_seconds = $7, status = $8, completed_at = $9
     WHERE id = $10 RETURNING *`,
    [totalMarks, obtainedMarks, percentage, correctCount, incorrectCount, unansweredCount, timeTakenSeconds, status, completedAt, attempt.id]
  );

  return rows[0];
}

// A lightweight auto-submit path used on next interaction after expiry
const expireIfNeeded = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const attemptResult = await db.query('SELECT * FROM attempts WHERE id = $1 AND user_id = $2', [id, userId]);
  const attempt = attemptResult.rows[0];
  if (!attempt) throw new ApiError(404, 'Attempt not found.');

  if (attempt.status !== 'IN_PROGRESS') {
    return res.json({ success: true, data: attempt });
  }
  if (new Date(attempt.expires_at) > new Date()) {
    return res.json({ success: true, data: attempt, message: 'Attempt still active.' });
  }

  const quizResult = await db.query('SELECT * FROM quizzes WHERE id = $1', [attempt.quiz_id]);
  const result = await scoreAndFinalizeAttempt(attempt, quizResult.rows[0]);
  res.json({ success: true, data: result });
});

// GET /api/attempts (student) - attempt history
const listMyAttempts = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { rows } = await db.query(
    `SELECT a.id, a.percentage, a.status, a.started_at, a.completed_at,
            q.id AS quiz_id, q.title AS quiz_title
     FROM attempts a
     JOIN quizzes q ON q.id = a.quiz_id
     WHERE a.user_id = $1 AND a.status IN ('PASSED','FAILED','EXPIRED')
     ORDER BY a.started_at DESC`,
    [userId]
  );
  res.json({ success: true, data: rows });
});

// GET /api/attempts/:id (student) - detailed result + review
const getAttemptById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const isAdmin = req.user.role === 'ADMIN';

  const attemptResult = await db.query(
    `SELECT a.*, q.title AS quiz_title, q.passing_score, q.questions_per_attempt
     FROM attempts a JOIN quizzes q ON q.id = a.quiz_id
     WHERE a.id = $1 ${isAdmin ? '' : 'AND a.user_id = $2'}`,
    isAdmin ? [id] : [id, userId]
  );
  const attempt = attemptResult.rows[0];
  if (!attempt) throw new ApiError(404, 'Attempt not found.');

  const questionIds = await getAttemptQuestionIds(attempt.id, attempt.quiz_id, attempt.questions_per_attempt);

  const { rows: questionRows } = await db.query(
    `SELECT q.id AS question_id, q.question_text, q.explanation, q.marks, q.question_type
     FROM questions q WHERE q.id = ANY($1::uuid[])`,
    [questionIds]
  );
  const questionById = questionRows.reduce((acc, q) => {
    acc[q.question_id] = q;
    return acc;
  }, {});

  const { rows: answerRows } = await db.query(
    'SELECT * FROM answers WHERE attempt_id = $1',
    [id]
  );
  const answerByQuestion = answerRows.reduce((acc, a) => {
    acc[a.question_id] = a;
    return acc;
  }, {});

  const { rows: optionRows } = await db.query(
    `SELECT id, question_id, option_text, is_correct FROM options WHERE question_id = ANY($1::uuid[])`,
    [questionIds]
  );
  const optionsByQuestion = optionRows.reduce((acc, o) => {
    acc[o.question_id] = acc[o.question_id] || [];
    acc[o.question_id].push(o);
    return acc;
  }, {});

  const review = questionIds.map((qId) => {
    const q = questionById[qId];
    const answer = answerByQuestion[qId];
    const shuffledOptions = seededShuffle(optionsByQuestion[qId] || [], `${attempt.id}:${qId}`);
    const correctOptionIds = shuffledOptions.filter((o) => o.is_correct).map((o) => o.id);
    return {
      question_id: qId,
      question_text: q.question_text,
      explanation: q.explanation,
      marks: q.marks,
      question_type: q.question_type,
      selected_option_ids: answer?.selected_option_ids || [],
      is_correct: answer?.is_correct ?? null,
      correct_option_ids: correctOptionIds,
      options: shuffledOptions.map((o) => ({ id: o.id, option_text: o.option_text })),
    };
  });

  res.json({ success: true, data: { ...attempt, review } });
});

module.exports = {
  startAttempt,
  saveAnswer,
  submitAttempt,
  expireIfNeeded,
  listMyAttempts,
  getAttemptById,
};
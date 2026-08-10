const express = require('express');
const { body } = require('express-validator');
const questionController = require('../controllers/questionController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');

const router = express.Router();

router.get(
  '/quizzes/:quizId/questions',
  requireAuth,
  requireRole('ADMIN'),
  questionController.listQuestionsAdmin
);

router.post(
  '/quizzes/:quizId/questions',
  requireAuth,
  requireRole('ADMIN'),
  [body('question_text').trim().notEmpty().withMessage('Question text is required.')],
  validate,
  questionController.createQuestion
);

router.put(
  '/questions/:id',
  requireAuth,
  requireRole('ADMIN'),
  questionController.updateQuestion
);

router.delete(
  '/questions/:id',
  requireAuth,
  requireRole('ADMIN'),
  questionController.deleteQuestion
);

module.exports = router;
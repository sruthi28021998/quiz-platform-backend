const express = require('express');
const { body } = require('express-validator');
const quizController = require('../controllers/quizController');
const { requireAuth, requireRole, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');

const router = express.Router();

router.get('/', optionalAuth, quizController.listQuizzes);
router.get('/:id', optionalAuth, quizController.getQuizById);

router.post(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  [
    body('title').trim().notEmpty().withMessage('Title is required.'),
    body('duration_minutes').isInt({ min: 1 }).withMessage('Duration must be a positive number of minutes.'),
    body('passing_score').optional().isFloat({ min: 0, max: 100 }),
    body('max_attempts').optional().isInt({ min: 1 }),
  ],
  validate,
  quizController.createQuiz
);

router.put('/:id', requireAuth, requireRole('ADMIN'), quizController.updateQuiz);

router.patch(
  '/:id/publish',
  requireAuth,
  requireRole('ADMIN'),
  [body('status').isIn(['DRAFT', 'PUBLISHED', 'UNPUBLISHED'])],
  validate,
  quizController.setQuizStatus
);

router.delete('/:id', requireAuth, requireRole('ADMIN'), quizController.deleteQuiz);

module.exports = router;
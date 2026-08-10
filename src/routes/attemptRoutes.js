const express = require('express');
const { body } = require('express-validator');
const attemptController = require('../controllers/attemptController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');

const router = express.Router();

router.use(requireAuth);

// Student-only actions
router.post('/quizzes/:quizId/start', requireRole('STUDENT'), attemptController.startAttempt);
router.put(
  '/attempts/:id/answer',
  requireRole('STUDENT'),
  [body('question_id').notEmpty(), body('selected_option_ids').isArray({ min: 1 })],
  attemptController.saveAnswer
);
router.post(
  '/quizzes/submit',
  requireRole('STUDENT'),
  [body('attempt_id').notEmpty()],
  validate,
  attemptController.submitAttempt
);
router.post('/attempts/:id/expire-check', requireRole('STUDENT'), attemptController.expireIfNeeded);
router.get('/attempts', requireRole('STUDENT'), attemptController.listMyAttempts);

// Shared (student sees own, admin sees any - enforced in controller)
router.get('/attempts/:id', attemptController.getAttemptById);

module.exports = router;
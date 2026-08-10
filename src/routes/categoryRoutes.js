const express = require('express');
const { body } = require('express-validator');
const categoryController = require('../controllers/categoryController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');

const router = express.Router();

router.get('/', categoryController.listCategories);
router.get('/:id/quizzes', categoryController.getCategoryQuizzes);

router.post(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  [body('name').trim().notEmpty().withMessage('Category name is required.')],
  validate,
  categoryController.createCategory
);

router.put('/:id', requireAuth, requireRole('ADMIN'), categoryController.updateCategory);
router.delete('/:id', requireAuth, requireRole('ADMIN'), categoryController.deleteCategory);

module.exports = router;
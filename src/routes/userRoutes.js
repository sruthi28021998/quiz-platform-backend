const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');

const router = express.Router();

router.use(requireAuth, requireRole('ADMIN'));

router.get('/', userController.listUsers);
router.get('/:id', userController.getUserById);
router.put('/:id', userController.updateUser);
router.delete('/:id', userController.deleteUser);
router.patch(
  '/:id/status',
  [body('status').isIn(['ACTIVE', 'INACTIVE'])],
  validate,
  userController.updateUserStatus
);

router.post(
  '/admins',
  [
    body('name').trim().notEmpty(),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }),
  ],
  validate,
  userController.createAdmin
);

module.exports = router;
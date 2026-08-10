const express = require('express');
const controller = require('../controllers/adminController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('ADMIN'));

router.get('/dashboard', controller.getDashboardStats);
router.get('/analytics', controller.getAnalytics);
router.get('/attempts', controller.listAllAttempts);

module.exports = router;
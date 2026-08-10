const express = require('express');
const controller = require('../controllers/studentDashboardController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', requireAuth, requireRole('STUDENT'), controller.getDashboard);

module.exports = router;
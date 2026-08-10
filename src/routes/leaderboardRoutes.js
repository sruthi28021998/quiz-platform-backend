const express = require('express');
const controller = require('../controllers/leaderboardController');

const router = express.Router();

// Public leaderboard - anyone can view to boost engagement
router.get('/', controller.getLeaderboard);

module.exports = router;
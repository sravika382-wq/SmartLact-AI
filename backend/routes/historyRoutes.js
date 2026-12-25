const express = require('express');
const { getHistory, getStats, deleteHistory } = require('../controllers/historyController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', authMiddleware, getHistory);
router.get('/stats', authMiddleware, getStats);
router.delete('/:id', authMiddleware, deleteHistory);

module.exports = router;

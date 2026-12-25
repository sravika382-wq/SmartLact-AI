const express = require('express');
const { register, login, logout, checkAuth, getAllUsers } = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/check', authMiddleware, checkAuth);
router.get('/users', getAllUsers);

module.exports = router;

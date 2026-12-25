const express = require('express');
const { 
  submitFeedback, 
  getUserFeedbacks, 
  getAllFeedbacks, 
  replyToFeedback 
} = require('../controllers/feedbackController');
const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/')
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
    cb(null, uniqueSuffix + path.extname(file.originalname))
  }
});

const upload = multer({ storage: storage });

const router = express.Router();

router.post('/', authMiddleware, upload.array('attachments', 5), submitFeedback);
router.get('/user', authMiddleware, getUserFeedbacks);
router.get('/admin', authMiddleware, adminMiddleware, getAllFeedbacks);
router.post('/reply', authMiddleware, adminMiddleware, replyToFeedback);

module.exports = router;

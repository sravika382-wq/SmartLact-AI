const express = require('express');
const {
  getSystemStats,
  getAllUsers,
  getAllHistory,
  getSystemHealth,
  deleteUser,
  updateUserRole,
  toggleSystemState
} = require('../controllers/adminController');
const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');

const router = express.Router();

// All admin routes require authentication + admin role
router.use(authMiddleware);
router.use(adminMiddleware);

router.get('/stats', getSystemStats);
router.get('/users', getAllUsers);
router.get('/history', getAllHistory);
router.get('/system', getSystemHealth);
router.delete('/users/:id', deleteUser);
router.patch('/users/:id/role', updateUserRole);
router.post('/system/toggle', toggleSystemState);

module.exports = router;

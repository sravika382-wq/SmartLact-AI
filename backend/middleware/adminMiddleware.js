const User = require('../models/User');

/**
 * Admin authorization middleware.
 * Must be used AFTER authMiddleware (requires req.user to be set).
 * Verifies the authenticated user has 'admin' role.
 */
const adminMiddleware = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('role');
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }
    next();
  } catch (err) {
    console.error('Admin middleware error:', err.message);
    res.status(500).json({ message: 'Server error during authorization' });
  }
};

module.exports = adminMiddleware;

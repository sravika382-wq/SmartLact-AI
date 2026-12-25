const User = require('../models/User');
const History = require('../models/History');
const Settings = require('../models/Settings');
const mongoose = require('mongoose');

/**
 * GET /api/admin/stats
 * System-wide statistics for the admin dashboard
 */
const getSystemStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalAdmins = await User.countDocuments({ role: 'admin' });
    const totalScans = await History.countDocuments();
    const completedScans = await History.countDocuments({ status: 'Completed' });
    const failedScans = await History.countDocuments({ status: 'Failed' });
    const pendingScans = await History.countDocuments({ status: { $in: ['Pending', 'Processing'] } });

    // Class distribution across ALL users
    const classDistribution = await History.aggregate([
      { $match: { status: 'Completed' } },
      { $group: { _id: '$prediction', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Average confidence across all completed scans
    const avgConfResult = await History.aggregate([
      { $match: { status: 'Completed', confidence: { $gt: 0 } } },
      { $group: { _id: null, avg: { $avg: '$confidence' } } }
    ]);
    const avgConfidence = avgConfResult.length > 0 ? Math.round(avgConfResult[0].avg * 10) / 10 : 0;

    // Daily scan counts for last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dailyScans = await History.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Users registered today
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const newUsersToday = await User.countDocuments({ createdAt: { $gte: todayStart } });

    // Scans today
    const scansToday = await History.countDocuments({ createdAt: { $gte: todayStart } });

    // Users active in last 7 days (users who have scans)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const activeUsersResult = await History.distinct('user', { createdAt: { $gte: weekAgo } });
    const activeUsersWeek = activeUsersResult.length;

    res.json({
      totalUsers,
      totalAdmins,
      totalScans,
      completedScans,
      failedScans,
      pendingScans,
      classDistribution: classDistribution.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {}),
      avgConfidence,
      dailyScans: dailyScans.map(d => ({ date: d._id, count: d.count })),
      newUsersToday,
      scansToday,
      activeUsersWeek
    });
  } catch (err) {
    console.error('Admin getSystemStats error:', err);
    res.status(500).json({ message: 'Failed to fetch system statistics' });
  }
};

/**
 * GET /api/admin/users
 * Get all registered users with their scan counts
 */
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });

    // Get scan counts per user
    const scanCounts = await History.aggregate([
      { $group: { _id: '$user', totalScans: { $sum: 1 }, completedScans: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } } } }
    ]);

    const scanMap = {};
    scanCounts.forEach(s => {
      scanMap[s._id.toString()] = { totalScans: s.totalScans, completedScans: s.completedScans };
    });

    // Get last scan date per user
    const lastScanDates = await History.aggregate([
      { $group: { _id: '$user', lastScan: { $max: '$createdAt' } } }
    ]);
    const lastScanMap = {};
    lastScanDates.forEach(s => {
      lastScanMap[s._id.toString()] = s.lastScan;
    });

    const enrichedUsers = users.map(user => ({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      totalScans: scanMap[user._id.toString()]?.totalScans || 0,
      completedScans: scanMap[user._id.toString()]?.completedScans || 0,
      lastScan: lastScanMap[user._id.toString()] || null
    }));

    res.json(enrichedUsers);
  } catch (err) {
    console.error('Admin getAllUsers error:', err);
    res.status(500).json({ message: 'Failed to fetch users' });
  }
};

/**
 * GET /api/admin/history
 * Get all scan history across ALL users (with user info populated)
 */
const getAllHistory = async (req, res) => {
  try {
    const { prediction, status, limit = 100 } = req.query;
    let query = {};

    if (prediction && prediction !== 'All') query.prediction = prediction;
    if (status && status !== 'All') query.status = status;

    const history = await History.find(query)
      .populate('user', 'name email role')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json(history);
  } catch (err) {
    console.error('Admin getAllHistory error:', err);
    res.status(500).json({ message: 'Failed to fetch history' });
  }
};

/**
 * GET /api/admin/system
 * System health and model configuration details
 */
const getSystemHealth = async (req, res) => {
  try {
    // MongoDB connection status
    const mongoStatus = mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected';

    // Check Redis/Worker status
    let workerStatus = 'Unknown';
    try {
      const redis = require('ioredis');
      const client = new redis(process.env.CELERY_BROKER_URL || 'redis://localhost:6379/0');
      await client.ping();
      workerStatus = 'Connected';
      client.disconnect();
    } catch {
      workerStatus = 'Disconnected';
    }

    // Get System Deactivated state from Settings DB
    let systemState = await Settings.findOne({ key: 'systemDeactivated' });
    if (!systemState) {
      systemState = await Settings.create({ key: 'systemDeactivated', value: false });
    }

    res.json({
      isSystemDeactivated: systemState.value,
      mongodb: mongoStatus,
      redis: workerStatus,
      uptime: Math.floor(process.uptime()),
      nodeVersion: process.version,
      memoryUsage: {
        rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
        heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024)
      },
      environment: process.env.NODE_ENV || 'development',
      model: {
        architecture: 'ResNet-50 Multi-Task (Custom Fine-tuned)',
        parameters: '~25.6M',
        classes: ['Dry Period', 'Fresh Cow', 'Peri-partum', 'Late Lactation', 'Peak Lactation'],
        outputHeads: 'Classification (5-class) + Mastitis Detection + DMY Regression',
        fusionLayer: 'CNN (2048) + Tabular (32) → Shared FC (256)',
        inputSize: '224×224×3 + Tabular (2)',
        preprocessing: 'Resize 224×224 → Normalize → TTA (Horizontal Flip)',
        lossFunction: 'Focal Loss + BCEWithLogits + MSE',
        optimizer: 'AdamW (lr=1e-4, wd=1e-4)',
        scheduler: 'CosineAnnealingLR (T_max=20)',
        epochs: '20',
        normMean: '[0.485, 0.456, 0.406]',
        normStd: '[0.229, 0.224, 0.225]',
        testAccuracy: '~80%',
        framework: 'PyTorch (torchvision)',
        dropout: '0.5'
      }
    });
  } catch (err) {
    console.error('Admin getSystemHealth error:', err);
    res.status(500).json({ message: 'Failed to fetch system health' });
  }
};

/**
 * DELETE /api/admin/users/:id
 * Delete a user and all their history
 */
const deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    // Prevent self-deletion
    if (userId === req.user.id) {
      return res.status(400).json({ message: 'Cannot delete your own admin account' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Delete all user's history
    await History.deleteMany({ user: userId });
    await User.findByIdAndDelete(userId);

    res.json({ message: `User "${user.name}" and all associated data deleted successfully` });
  } catch (err) {
    console.error('Admin deleteUser error:', err);
    res.status(500).json({ message: 'Failed to delete user' });
  }
};

/**
 * PATCH /api/admin/users/:id/role
 * Update a user's role (promote/demote)
 */
const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    const userId = req.params.id;

    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role. Must be "user" or "admin"' });
    }

    // Prevent self-demotion
    if (userId === req.user.id && role === 'user') {
      return res.status(400).json({ message: 'Cannot demote your own admin account' });
    }

    const user = await User.findByIdAndUpdate(userId, { role }, { new: true }).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: `User "${user.name}" role updated to ${role}`, user });
  } catch (err) {
    console.error('Admin updateUserRole error:', err);
    res.status(500).json({ message: 'Failed to update user role' });
  }
};

/**
 * POST /api/admin/system/toggle
 * Toggle the global systemDeactivated state
 */
const toggleSystemState = async (req, res) => {
  try {
    let systemState = await Settings.findOne({ key: 'systemDeactivated' });
    
    if (!systemState) {
      systemState = new Settings({ key: 'systemDeactivated', value: true });
    } else {
      systemState.value = !systemState.value;
    }
    
    await systemState.save();
    
    res.json({ 
      message: systemState.value ? 'System has been deactivated' : 'System is now active',
      isSystemDeactivated: systemState.value
    });
  } catch (err) {
    console.error('Admin toggleSystemState error:', err);
    res.status(500).json({ message: 'Failed to toggle system state' });
  }
};

module.exports = { getSystemStats, getAllUsers, getAllHistory, getSystemHealth, deleteUser, updateUserRole, toggleSystemState };

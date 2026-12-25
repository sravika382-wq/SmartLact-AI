const Settings = require('../models/Settings');

const systemActiveMiddleware = async (req, res, next) => {
  try {
    const systemState = await Settings.findOne({ key: 'systemDeactivated' });
    if (systemState && systemState.value === true) {
      return res.status(403).json({ message: 'Server stopped for maintenance. Contact admin for more info.' });
    }
    next();
  } catch (error) {
    console.error('System Active Middleware Error:', error);
    next(); // Fail open if DB read fails, though ideally it should succeed
  }
};

module.exports = systemActiveMiddleware;

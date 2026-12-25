require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const authRoutes = require('./routes/authRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const historyRoutes = require('./routes/historyRoutes');
const adminRoutes = require('./routes/adminRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const { initWorker } = require('./worker/predictWorker');
const User = require('./models/User');
const crypto = require('crypto');

const app = express();

const PORT = process.env.PORT || 5000;

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

app.use(cors({
  origin: [process.env.CLIENT_URL || 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174'],
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser());

app.use('/uploads', (req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  next();
}, express.static('uploads'));

app.use('/api/auth', authRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/feedback', feedbackRoutes);

app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

/**
 * Seed default admin account on first startup.
 * Creates admin@smartlact.ai / admin123 if no admin exists.
 */
const seedAdmin = async () => {
  try {
    const existingAdmin = await User.findOne({ role: 'admin' });
    if (!existingAdmin) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('admin123', salt);
      await User.create({
        name: 'Admin',
        email: 'admin@smartlact.ai',
        password: hashedPassword,
        role: 'admin'
      });
      console.log('🔑 Default admin account created (admin@smartlact.ai / admin123)');
    } else {
      if (existingAdmin.name === 'System Administrator') {
        existingAdmin.name = 'Admin';
        await existingAdmin.save();
        console.log('🔑 Admin account name updated to "Admin"');
      } else {
        console.log('🔑 Admin account already exists');
      }
    }
  } catch (err) {
    console.error('⚠️ Admin seeder error:', err.message);
  }
};

const startServer = async () => {
  try {
    console.log('Connecting to MongoDB...');
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is not defined in .env file');
    }
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB connected successfully');

    // Seed default admin account
    await seedAdmin();

    // Initialize Celery Worker
    try {
      console.log('Initializing Worker (Redis)...');
      initWorker();
      console.log('✅ Worker initialized');
    } catch (workerErr) {
      console.error('⚠️ Failed to initialize worker. Is Redis running?', workerErr.message);
      // Don't exit here, let the server run even without worker if possible
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`👉 API Base URL: http://localhost:${PORT}/api`);
    });
  } catch (err) {
    console.error('\n❌ CRITICAL: Backend Server failed to start');
    console.error('Error Details:', err.message);
    console.error('\nPOSSIBLE SOLUTIONS:');
    console.error('1. Make sure MongoDB is running (`net start MongoDB` on Windows)');
    console.error('2. Check your backend/.env file for correct MONGO_URI');
    console.error('3. Make sure port 5000 is not already in use\n');
    process.exit(1);
  }
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
  console.log(`Error: ${err.message}`);
});

startServer();

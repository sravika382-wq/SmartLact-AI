require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

const changeCreds = async () => {
  const newEmail = process.argv[2];
  const newPassword = process.argv[3];

  if (!newEmail || !newPassword) {
    console.log('❌ Error: Missing arguments');
    console.log('👉 Usage: node changeAdminCreds.js <new_email> <new_password>');
    console.log('Example: node changeAdminCreds.js myadmin@dairy.com supersecret123');
    process.exit(1);
  }

  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is not defined in .env file');
    }
    
    await mongoose.connect(process.env.MONGO_URI);
    
    // Find the first admin user
    const adminUser = await User.findOne({ role: 'admin' });
    
    if (!adminUser) {
      console.log('❌ Admin user not found. Please start the server once so the default admin gets created.');
      process.exit(1);
    }
    
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    
    adminUser.email = newEmail;
    adminUser.password = hashedPassword;
    await adminUser.save();
    
    console.log(`\n✅ Admin credentials updated successfully!`);
    console.log(`📧 New Email: ${newEmail}`);
    console.log(`🔑 New Password: ${newPassword}`);
    console.log(`\nYou can now log in with these new credentials.\n`);
    process.exit(0);
  } catch (err) {
    console.error('❌ Error updating admin credentials:', err.message);
    process.exit(1);
  }
};

changeCreds();

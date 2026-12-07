import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8 || Buffer.byteLength(ADMIN_PASSWORD, 'utf8') > 72) {
  console.error('Error: ADMIN_PASSWORD must be set in .env (8 chars to 72 bytes).');
  process.exit(1);
}

async function seedAdmin() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await User.init();

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    const normalizedEmail = ADMIN_EMAIL.trim().toLowerCase();

    await User.findOneAndUpdate(
      { email: normalizedEmail },
      { email: normalizedEmail, passwordHash, role: 'admin' },
      { upsert: true, new: true, runValidators: true }
    );

    console.log(`Administrator account ready for ${normalizedEmail}`);
  } catch (err) {
    console.error('Failed to seed admin:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();
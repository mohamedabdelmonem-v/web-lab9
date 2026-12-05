import mongoose from 'mongoose';
import { cleanJsonTransform } from './Author.js';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required.'],
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address.']
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required.'],
      select: false
    },
    role: {
      type: String,
      enum: {
        values: ['user', 'admin'],
        message: 'Role must be either user or admin.'
      },
      default: 'user'
    }
  },
  {
    timestamps: true,
    strict: true,
    toJSON: { transform: cleanJsonTransform }
  }
);

userSchema.index({ email: 1 }, { unique: true });

const User = mongoose.model('User', userSchema);
export default User;
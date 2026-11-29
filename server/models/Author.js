import mongoose from 'mongoose';

// Shared toJSON transform exposing id and removing _id and __v
export function cleanJsonTransform(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  return ret;
}

const currentYear = new Date().getFullYear();

const authorSchema = new mongoose.Schema(
  {
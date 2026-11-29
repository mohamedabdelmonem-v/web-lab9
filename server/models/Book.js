import mongoose from 'mongoose';
import { cleanJsonTransform } from './Author.js';

export const VALID_GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];
const currentYear = new Date().getFullYear();

const bookSchema = new mongoose.Schema(
  {
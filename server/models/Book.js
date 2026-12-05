import mongoose from 'mongoose';
import { cleanJsonTransform } from './Author.js';

export const VALID_GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];
const currentYear = new Date().getFullYear();

const bookSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Book owner is required.']
    },
    title: {
      type: String,
      required: [true, 'Book title is required.'],
      trim: true,
      minlength: [1, 'Title must be at least 1 character.'],
      maxlength: [100, 'Title cannot exceed 100 characters.']
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'Author reference is required.']
    },
    year: {
      type: Number,
      required: [true, 'Publication year is required.'],
      validate: {
        validator: (v) => Number.isInteger(v) && v >= 1000 && v <= currentYear,
        message: `Year must be an integer between 1000 and ${currentYear}.`
      }
      },
    genre: {
      type: String,
      enum: {
        values: VALID_GENRES,
        message: `Genre must be one of: ${VALID_GENRES.join(', ')}.`
      },
      default: 'other'
    },
    read: {
      type: Boolean,
      default: false
    },
    rating: {
      type: Number,
      default: null,
      validate: [
        {
          validator: (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 5),
          message: 'Rating must be an integer from 1 to 5, or null.'
        },
        {
          validator: function (v) {
            if (v !== null && !this.read) return false;
            return true;
          },
          message: 'A rating is allowed only when read is true.'
        }
      ]
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minlength: [1, 'Each tag must be at least 1 character.'],
          maxlength: [20, 'Each tag cannot exceed 20 characters.']
        }
      ],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 5,
        message: 'A book can have at most 5 tags.'
      }
    }
  },
  {
    timestamps: true,
    strict: true,
    toJSON: {
      transform: (doc, ret) => {
        cleanJsonTransform(doc, ret);
        // When populated, keep only { id, name }
        if (ret.owner && typeof ret.owner === 'object' && ret.owner._id) {
          ret.owner =ret.owner._id.toString();
        }else if (ret.owner) {
          ret.owner = ret.owner.toString();
        }
            if (ret.author && typeof ret.author === 'object' && ret.author.name) {
          ret.author = {
            id: ret.author.id || ret.author._id?.toString(),
            name: ret.author.name
          };
        }
        return ret;
      }
    }
  }
);

// Unique per owner: case-insensitive title + author + owner
bookSchema.index(
  { owner: 1, title: 1, author: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

const Book = mongoose.model('Book', bookSchema);
export default Book;
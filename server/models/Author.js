import mongoose from 'mongoose';

// Shared toJSON transform exposing id and removing _id and __v
export function cleanJsonTransform(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  return ret;
}

const currentYear = new Date().getFullYear();

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Author name is required.'],
      trim: true,
      minlength: [1, 'Author name must be at least 1 character.'],
      maxlength: [100, 'Author name cannot exceed 100 characters.']
    },
    born: {
      type: Number,
      validate: {
        validator: (v) => v === undefined || v === null || (Number.isInteger(v) && v >= 1000 && v <= currentYear),
        message: `Birth year must be an integer between 1000 and ${currentYear}.`
      }
    }
  },
  {
    timestamps: true,
    strict: true,
    toJSON: { transform: cleanJsonTransform }
  }
);

// Case-insensitive unique index on author name
authorSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

const Author = mongoose.model('Author', authorSchema);
export default Author;
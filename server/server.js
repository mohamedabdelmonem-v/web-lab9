import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Author from './models/Author.js';
import Book, { VALID_GENRES } from './models/Book.js';
import { requestLogger, validateId, requireAuth, requireRole } from './middleware/auth.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

// Validate JWT_SECRET at startup before listening
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('FATAL: JWT_SECRET environment variable must be set and at least 32 characters long.');
  process.exit(1);
}

// Precomputed dummy hash to equalize timing when login email does not exist
const DUMMY_HASH = '$2b$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234';

const app = express();

// 1. Deliberate Middleware Order: Logger -> CORS -> JSON Parser
app.use(requestLogger);
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count'] }));
app.use(express.json());

// Malformed JSON syntax handler
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON in request body.' });
  }
  next(err);
});

function handleDbError(err, res, next) {
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: 'Validation failed.', details });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: `Invalid ${err.path}: ${err.value}` });
  }
  if (err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate resource already exists.' });
  }
  return next(err);
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    JWT_SECRET,
    { algorithm: 'HS256', expiresIn: JWT_EXPIRES_IN }
  );
}

// ==================== PUBLIC AUTH ROUTES ====================

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password must be strings.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Password must not exceed 72 bytes.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    // Role is explicitly forced to 'user' regardless of request body
    const user = new User({ email, passwordHash, role: 'user' });
    await user.save();

    res.status(201).json(user);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password must be strings.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    // Always run bcrypt.compare to prevent user-enumeration timing leaks
    const hashToCompare = user ? user.passwordHash : DUMMY_HASH;
    const isMatch = await bcrypt.compare(password, hashToCompare);

    if (!user || !isMatch) {
      res.set('WWW-Authenticate', 'Bearer');
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.status(200).json({ token, user: user.toJSON() });
  } catch (err) {
    handleDbError(err, res, next);
  }
});

// ==================== PROTECTED ROUTE PREFIXES ====================

app.use('/api/me', requireAuth);
app.use('/api/books', requireAuth);
app.use('/api/authors', requireAuth);
app.use('/api/stats', requireAuth);

app.get('/api/me', (req, res) => {
  res.status(200).json(req.user);
});

// ==================== AUTHORS ROUTES (Shared read/create, Admin update/delete) ====================

app.get('/api/authors', async (req, res, next) => {
  try {
    const authors = await Author.find().sort({ name: 1 });
    res.status(200).json(authors);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.get('/api/authors/:id', validateId, async (req, res, next) => {
  try {
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: 'Author not found.' });
    res.status(200).json(author);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.post('/api/authors', async (req, res, next) => {
  try {
    const { name, born } = req.body || {};
    const author = new Author({ name, born });
    await author.save();
    res.status(201).location(`/api/authors/${author.id}`).json(author);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.patch('/api/authors/:id', validateId, requireRole('admin'), async (req, res, next) => {
  try {
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: 'Author not found.' });

    const { name, born } = req.body || {};
    if (name !== undefined) author.name = name;
    if (born !== undefined) author.born = born;

    await author.save();
    res.status(200).json(author);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.delete('/api/authors/:id', validateId, requireRole('admin'), async (req, res, next) => {
  try {
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: 'Author not found.' });

    // Check books across ALL users
    const bookCount = await Book.countDocuments({ author: author._id });
    if (bookCount > 0) {
      return res.status(409).json({ error: 'Cannot delete author who still has books.' });
    }

    await author.deleteOne();
    res.status(204).end();
  } catch (err) {
    handleDbError(err, res, next);
  }
});

// ==================== BOOKS ROUTES (Scoped strictly to req.user._id) ====================

app.get('/api/books', async (req, res, next) => {
  try {
    const allowedParams = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];
    for (const [key, val] of Object.entries(req.query)) {
      if (Array.isArray(val)) return res.status(400).json({ error: `Repeated query parameter: ${key}` });
      if (!allowedParams.includes(key)) return res.status(400).json({ error: `Unknown query parameter: ${key}` });
    }

    const { genre, read, author, tag, q, sort = 'createdAt', order = 'asc', limit = '10', page = '1' } = req.query;
    const filter = { owner: req.user._id };

    if (genre !== undefined) {
      if (!VALID_GENRES.includes(genre)) return res.status(400).json({ error: 'Invalid genre value.' });
      filter.genre = genre;
    }
    if (read !== undefined) {
      if (read !== 'true' && read !== 'false') return res.status(400).json({ error: 'Read parameter must be true or false.' });
      filter.read = read === 'true';
    }
    if (author !== undefined) {
      if (!mongoose.isObjectIdOrHexString(author)) return res.status(400).json({ error: 'Invalid author ID filter.' });
      filter.author = author;
    }
    if (tag !== undefined) {
      if (typeof tag !== 'string' || tag.trim() === '') return res.status(400).json({ error: 'Invalid tag filter.' });
      filter.tags = tag.trim().toLowerCase();
    }
    if (q !== undefined && q.trim() !== '') {
      filter.title = { $regex: escapeRegex(q.trim()), $options: 'i' };
    }

    if (!['title', 'year', 'rating', 'createdAt'].includes(sort)) return res.status(400).json({ error: 'Invalid sort field.' });
    if (!['asc', 'desc'].includes(order)) return res.status(400).json({ error: 'Order must be asc or desc.' });

    const limitNum = Number(limit);
    const pageNum = Number(page);
    if (!/^\d+$/.test(String(limit)) || limitNum < 1 || limitNum > 50) return res.status(400).json({ error: 'Limit must be 1 to 50.' });
    if (!/^\d+$/.test(String(page)) || pageNum < 1) return res.status(400).json({ error: 'Page must be a positive integer.' });

    const sortDir = order === 'asc' ? 1 : -1;
    const skip = (pageNum - 1) * limitNum;

    const [books, totalCount] = await Promise.all([
      Book.find(filter).sort({ [sort]: sortDir, _id: 1 }).skip(skip).limit(limitNum).populate('author', 'name'),
      Book.countDocuments(filter)
    ]);

    res.set('X-Total-Count', String(totalCount));
    res.status(200).json(books);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.get('/api/books/:id', validateId, async (req, res, next) => {
  try {
    const book = await Book.findOne({ _id: req.params.id, owner: req.user._id }).populate('author', 'name');
    if (!book) return res.status(404).json({ error: 'Book not found.' });
    res.status(200).json(book);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.post('/api/books', async (req, res, next) => {
  try {
    const { title, author, year, genre, read, rating, tags } = req.body || {};

    if (!author || !mongoose.isObjectIdOrHexString(author)) {
      return res.status(400).json({ error: 'A valid existing author ID is required.' });
    }
    if (!(await Author.exists({ _id: author }))) {
      return res.status(400).json({ error: 'Referenced author does not exist.' });
    }

    // Owner always comes from req.user._id (any owner in body is ignored)
    const book = new Book({ owner: req.user._id, title, author, year, genre, read, rating, tags });
    await book.save();
    await book.populate('author', 'name');

    res.status(201).location(`/api/books/${book.id}`).json(book);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.put('/api/books/:id', validateId, async (req, res, next) => {
  try {
    const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
    if (!book) return res.status(404).json({ error: 'Book not found.' });

    const { title, author, year, genre, read, rating, tags } = req.body || {};

    if (!author || !mongoose.isObjectIdOrHexString(author)) {
      return res.status(400).json({ error: 'A valid existing author ID is required.' });
    }
    if (!(await Author.exists({ _id: author }))) {
      return res.status(400).json({ error: 'Referenced author does not exist.' });
    }

    book.title = title;
    book.author = author;
    book.year = year;
    book.genre = genre !== undefined ? genre : 'other';
    book.read = read !== undefined ? read : false;
    book.rating = rating !== undefined ? rating : null;
    book.tags = tags !== undefined ? tags : [];

    await book.save();
    await book.populate('author', 'name');

    res.status(200).json(book);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.patch('/api/books/:id', validateId, async (req, res, next) => {
  try {
    const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
    if (!book) return res.status(404).json({ error: 'Book not found.' });

    const { title, author, year, genre, read, rating, tags } = req.body || {};

    if (author !== undefined) {
      if (!mongoose.isObjectIdOrHexString(author)) {
        return res.status(400).json({ error: 'Invalid author ID format.' });
      }
      if (!(await Author.exists({ _id: author }))) {
        return res.status(400).json({ error: 'Referenced author does not exist.' });
      }
      book.author = author;
    }

    if (title !== undefined) book.title = title;
    if (year !== undefined) book.year = year;
    if (genre !== undefined) book.genre = genre;
    if (read !== undefined) book.read = read;
    if (rating !== undefined) book.rating = rating;
    if (tags !== undefined) book.tags = tags;

    await book.save();
    await book.populate('author', 'name');

    res.status(200).json(book);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.delete('/api/books/:id', validateId, async (req, res, next) => {
  try {
    const deleted = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!deleted) return res.status(404).json({ error: 'Book not found.' });
    res.status(204).end();
  } catch (err) {
    handleDbError(err, res, next);
  }
});

// ==================== STATISTICS ROUTE (Caller's books only) ====================

app.get('/api/stats', async (req, res, next) => {
  try {
    const ownerMatch = { $match: { owner: req.user._id } };

    const [summary, genreGroups] = await Promise.all([
      Book.aggregate([
        ownerMatch,
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            read: { $sum: { $cond: ['$read', 1, 0] } },
            averageRating: { $avg: '$rating' }
          }
        }
      ]),
      Book.aggregate([
        ownerMatch,
        { $group: { _id: '$genre', count: { $sum: 1 } } }
      ])
    ]);

    const statsObj = summary[0] || { total: 0, read: 0, averageRating: null };
    const byGenre = {};
    for (const g of genreGroups) {
      byGenre[g._id] = g.count;
    }

    res.status(200).json({
      total: statsObj.total,
      read: statsObj.read,
      unread: statsObj.total - statsObj.read,
      averageRating: statsObj.averageRating !== null ? Number(statsObj.averageRating.toFixed(2)) : null,
      byGenre
    });
  } catch (err) {
    handleDbError(err, res, next);
  }
});

// 404 Fallback under /api
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Central 4-parameter Error Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Something went wrong' });
});

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await User.init();
    await Author.init();
    await Book.init();
    console.log('Connected to MongoDB and initialized indexes.');

    app.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT} (CORS: ${CLIENT_ORIGIN})`);
    });
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }
}

startServer();
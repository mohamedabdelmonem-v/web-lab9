import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book, { VALID_GENRES } from './models/Book.js';

const app = express();
const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

// Expose X-Total-Count header to the browser client
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count'] }));
app.use(express.json());

// Malformed JSON syntax error handler
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON in request body.' });
  }
  next(err);
});

// Shared Database Error Translation Helper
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

// ==================== AUTHORS ROUTES ====================

app.get('/api/authors', async (req, res, next) => {
  try {
    const authors = await Author.find().sort({ name: 1 });
    res.status(200).json(authors);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.get('/api/authors/:id', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ error: 'Invalid author ID format.' });
    }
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

app.patch('/api/authors/:id', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ error: 'Invalid author ID format.' });
    }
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

app.delete('/api/authors/:id', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ error: 'Invalid author ID format.' });
    }
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: 'Author not found.' });

    // Referential integrity check: forbid deleting an author who still has books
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

// ==================== BOOKS ROUTES ====================

app.get('/api/books', async (req, res, next) => {
  try {
    const allowedParams = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];
    for (const [key, val] of Object.entries(req.query)) {
      if (Array.isArray(val)) {
        return res.status(400).json({ error: `Repeated query parameter: ${key}` });
      }
      if (!allowedParams.includes(key)) {
        return res.status(400).json({ error: `Unknown query parameter: ${key}` });
      }
    }

    const { genre, read, author, tag, q, sort = 'createdAt', order = 'asc', limit = '10', page = '1' } = req.query;

    const filter = {};

    if (genre !== undefined) {
      if (!VALID_GENRES.includes(genre)) {
        return res.status(400).json({ error: 'Invalid genre value.' });
      }
      filter.genre = genre;
    }

    if (read !== undefined) {
      if (read !== 'true' && read !== 'false') {
        return res.status(400).json({ error: 'Read parameter must be true or false.' });
      }
      filter.read = read === 'true';
    }

    if (author !== undefined) {
      if (!mongoose.isObjectIdOrHexString(author)) {
        return res.status(400).json({ error: 'Invalid author ID filter.' });
      }
      filter.author = author;
    }

    if (tag !== undefined) {
      if (typeof tag !== 'string' || tag.trim() === '') {
        return res.status(400).json({ error: 'Invalid tag filter.' });
      }
      filter.tags = tag.trim().toLowerCase();
    }

    if (q !== undefined && q.trim() !== '') {
      filter.title = { $regex: escapeRegex(q.trim()), $options: 'i' };
    }

    if (!['title', 'year', 'rating', 'createdAt'].includes(sort)) {
      return res.status(400).json({ error: 'Invalid sort field.' });
    }
    if (!['asc', 'desc'].includes(order)) {
      return res.status(400).json({ error: 'Order must be asc or desc.' });
    }

    const limitNum = Number(limit);
    const pageNum = Number(page);
    if (!/^\d+$/.test(String(limit)) || limitNum < 1 || limitNum > 50) {
      return res.status(400).json({ error: 'Limit must be an integer between 1 and 50.' });
    }
    if (!/^\d+$/.test(String(page)) || pageNum < 1) {
      return res.status(400).json({ error: 'Page must be a positive integer.' });
    }

    const sortDir = order === 'asc' ? 1 : -1;
    const skip = (pageNum - 1) * limitNum;

    const [books, totalCount] = await Promise.all([
      Book.find(filter)
        .sort({ [sort]: sortDir, _id: 1 })
        .skip(skip)
        .limit(limitNum)
        .populate('author', 'name'),
      Book.countDocuments(filter)
    ]);

    res.set('X-Total-Count', String(totalCount));
    res.status(200).json(books);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.get('/api/books/:id', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ error: 'Invalid book ID format.' });
    }
    const book = await Book.findById(req.params.id).populate('author', 'name');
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
    const authorExists = await Author.exists({ _id: author });
    if (!authorExists) {
      return res.status(400).json({ error: 'Referenced author does not exist.' });
    }

    const book = new Book({ title, author, year, genre, read, rating, tags });
    await book.save();
    await book.populate('author', 'name');

    res.status(201).location(`/api/books/${book.id}`).json(book);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.put('/api/books/:id', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ error: 'Invalid book ID format.' });
    }
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found.' });

    const { title, author, year, genre, read, rating, tags } = req.body || {};

    if (!author || !mongoose.isObjectIdOrHexString(author)) {
      return res.status(400).json({ error: 'A valid existing author ID is required.' });
    }
    const authorExists = await Author.exists({ _id: author });
    if (!authorExists) {
      return res.status(400).json({ error: 'Referenced author does not exist.' });
    }

    // Complete replacement: omitted optional fields return to schema defaults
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

app.patch('/api/books/:id', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ error: 'Invalid book ID format.' });
    }
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found.' });

    const { title, author, year, genre, read, rating, tags } = req.body || {};

    if (author !== undefined) {
      if (!mongoose.isObjectIdOrHexString(author)) {
        return res.status(400).json({ error: 'Invalid author ID format.' });
      }
      const authorExists = await Author.exists({ _id: author });
      if (!authorExists) {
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

app.delete('/api/books/:id', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ error: 'Invalid book ID format.' });
    }
    const book = await Book.findByIdAndDelete(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found.' });
    res.status(204).end();
  } catch (err) {
    handleDbError(err, res, next);
  }
});

// ==================== STATISTICS ROUTE ====================

app.get('/api/stats', async (req, res, next) => {
  try {
    const [summary, genreGroups] = await Promise.all([
      Book.aggregate([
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

// Four-parameter central error-handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Something went wrong' });
});

// Connect to MongoDB & initialize indexes before listening
async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await Author.init();
    await Book.init();
    console.log('Connected to MongoDB and initialized indexes.');

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT} (CORS origin: ${CLIENT_ORIGIN})`);
    });
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }
}

startServer();
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const SEED_PASSWORD = process.env.SEED_PASSWORD;

if (!SEED_PASSWORD || SEED_PASSWORD.length < 8) {
  console.error('Error: SEED_PASSWORD environment variable must be set (min 8 chars).');
  process.exit(1);
}

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await Author.init();
    await Book.init();

    await Book.deleteMany({});
    await Author.deleteMany({});
    await User.deleteMany({});

   const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);

    const [alice, bob, admin] = await User.insertMany([
      { email: 'alice@example.com', passwordHash, role: 'user' },
      { email: 'bob@example.com', passwordHash, role: 'user' },
      { email: 'admin@example.com', passwordHash, role: 'admin' }
    ]);

    const [herbert, tolkien, harari, orwell, martin] = await Author.insertMany([
      { name: 'Frank Herbert', born: 1920 },
      { name: 'J.R.R. Tolkien', born: 1892 },
      { name: 'Yuval Noah Harari', born: 1976 },
      { name: 'George Orwell', born: 1903 },
      { name: 'Robert C. Martin', born: 1952 }
    ]);

    await Book.insertMany([
      { owner: alice._id, title: 'Dune', author: herbert._id, year: 1965, genre: 'science', read: true, rating: 5, tags: ['sci-fi', 'classic', 'desert'] },
      { owner: alice._id, title: 'The Hobbit', author: tolkien._id, year: 1937, genre: 'fantasy', read: true, rating: 5, tags: ['adventure', 'dragons'] },
      { owner: alice._id, title: 'Sapiens', author: harari._id, year: 2011, genre: 'history', read: false, rating: null, tags: ['anthropology'] },
      { owner: alice._id, title: '1984', author: orwell._id, year: 1949, genre: 'fiction', read: true, rating: 4, tags: ['dystopia'] },
      { owner: bob._id, title: 'Dune', author: herbert._id, year: 1965, genre: 'science', read: false, rating: null, tags: ['sci-fi'] },
      { owner: bob._id, title: 'The Silmarillion', author: tolkien._id, year: 1977, genre: 'fantasy', read: true, rating: 4, tags: ['mythology'] },
      { owner: bob._id, title: 'Homo Deus', author: harari._id, year: 2015, genre: 'history', read: false, rating: null, tags: [] },
      { owner: bob._id, title: 'Clean Code', author: martin._id, year: 2008, genre: 'non-fiction', read: true, rating: 5, tags: ['programming', 'software'] }
    ]);

    console.log('Seeded 3 users (alice, bob, admin), 5 authors, and 8 books successfully.');
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
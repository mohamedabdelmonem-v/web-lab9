import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await Author.init();
    await Book.init();

    await Book.deleteMany({});
    await Author.deleteMany({});

    const authors = await Author.insertMany([
      { name: 'Frank Herbert', born: 1920 },
      { name: 'J.R.R. Tolkien', born: 1892 },
      { name: 'Yuval Noah Harari', born: 1976 },
      { name: 'George Orwell', born: 1903 },
      { name: 'Robert C. Martin', born: 1952 }
    ]);

    const [herbert, tolkien, harari, orwell, martin] = authors;

    await Book.insertMany([
      { title: 'Dune', author: herbert._id, year: 1965, genre: 'science', read: true, rating: 5, tags: ['sci-fi', 'classic', 'desert'] },
      { title: 'Dune Messiah', author: herbert._id, year: 1969, genre: 'science', read: false, rating: null, tags: ['sci-fi', 'sequel'] },
      { title: 'The Hobbit', author: tolkien._id, year: 1937, genre: 'fantasy', read: true, rating: 5, tags: ['adventure', 'dragons'] },
      { title: 'The Silmarillion', author: tolkien._id, year: 1977, genre: 'fantasy', read: false, rating: null, tags: ['mythology'] },
      { title: 'Sapiens', author: harari._id, year: 2011, genre: 'history', read: true, rating: 4, tags: ['anthropology', 'history'] },
      { title: 'Homo Deus', author: harari._id, year: 2015, genre: 'history', read: false, rating: null, tags: [] },
      { title: '1984', author: orwell._id, year: 1949, genre: 'fiction', read: true, rating: 5, tags: ['dystopia', 'politics'] },
      { title: 'Clean Code', author: martin._id, year: 2008, genre: 'non-fiction', read: true, rating: 4, tags: ['programming', 'software'] }
    ]);

    console.log('Database seeded successfully with 5 authors and 8 books.');
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
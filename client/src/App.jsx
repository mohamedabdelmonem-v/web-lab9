import React, { useState, useEffect, useCallback } from 'react';
import {
  fetchBooks,
  fetchStats,
  createBook,
  replaceBook,
  patchBook,
  deleteBook
} from './api/books.js';
import { fetchAuthors, createAuthor, deleteAuthor } from './api/authors.js';
import StatsPanel from './components/StatsPanel.jsx';
import AuthorManager from './components/AuthorManager.jsx';
import BookForm from './components/BookForm.jsx';
import BookItem from './components/BookItem.jsx';

const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];
const PAGE_LIMIT = 5;

export default function App() {
  const [books, setBooks] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [authors, setAuthors] = useState([]);
  const [stats, setStats] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingBook, setEditingBook] = useState(null);

  // Filters, sorting, and pagination
  const [q, setQ] = useState('');
  const [genre, setGenre] = useState('');
  const [authorFilter, setAuthorFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');
  const [sort, setSort] = useState('createdAt');
  const [order, setOrder] = useState('asc');
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));

  const loadAuthorsAndStats = useCallback(async (signal) => {
    try {
      const [authorsData, statsData] = await Promise.all([
        fetchAuthors(signal),
        fetchStats(signal)
      ]);
      setAuthors(authorsData);
      setStats(statsData);
    } catch (err) {
      if (err.name !== 'AbortError') console.error(err);
    }
  }, []);

  const loadBooks = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const { books: fetchedBooks, totalCount: count } = await fetchBooks(
        { q, genre, author: authorFilter, tag: tagFilter, read: readFilter, sort, order, page, limit: PAGE_LIMIT },
        signal
      );
      setBooks(fetchedBooks);
      setTotalCount(count);
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [q, genre, authorFilter, tagFilter, readFilter, sort, order, page]);

  useEffect(() => {
    const controller = new AbortController();
    loadAuthorsAndStats(controller.signal);
    return () => controller.abort();
  }, [loadAuthorsAndStats]);

  useEffect(() => {
    const controller = new AbortController();
    loadBooks(controller.signal);
    return () => controller.abort();
  }, [loadBooks]);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const handleAddAuthor = async (authorData) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await createAuthor(authorData);
      await loadAuthorsAndStats();
      return true;
    } catch (err) {
      setActionError({ message: err.message, details: err.details || [] });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAuthor = async (id) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await deleteAuthor(id);
      if (authorFilter === id) setAuthorFilter('');
      await loadAuthorsAndStats();
    } catch (err) {
      setActionError({ message: err.message, details: err.details || [] });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBookSubmit = async (payload) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      if (editingBook) {
        await replaceBook(editingBook.id, payload);
        setEditingBook(null);
      } else {
        await createBook(payload);
      }
      await Promise.all([loadBooks(), loadAuthorsAndStats()]);
    } catch (err) {
      setActionError({ message: err.message, details: err.details || [] });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleRead = async (book) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      const nextRead = !book.read;
      await patchBook(book.id, { read: nextRead, rating: nextRead ? book.rating : null });
      await Promise.all([loadBooks(), loadAuthorsAndStats()]);
    } catch (err) {
      setActionError({ message: err.message, details: err.details || [] });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRate = async (id, rating) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await patchBook(id, { rating });
      await Promise.all([loadBooks(), loadAuthorsAndStats()]);
    } catch (err) {
      setActionError({ message: err.message, details: err.details || [] });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteBook = async (id) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await deleteBook(id);
      if (editingBook?.id === id) setEditingBook(null);

      // If deleting the last book on a page > 1, go back one page
      if (books.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await loadBooks();
      }
      await loadAuthorsAndStats();
    } catch (err) {
      setActionError({ message: err.message, details: err.details || [] });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '900px', margin: '30px auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif' }}>
      <h1>Reading List (MongoDB Edition)</h1>

      <StatsPanel stats={stats} />

      {actionError && (
        <div style={{ padding: '12px', background: '#fee2e2', color: '#991b1b', borderRadius: '6px', marginBottom: '15px' }}>
          <strong>Error:</strong> {actionError.message}
          {actionError.details.length > 0 && (
            <ul style={{ marginTop: '6px', paddingLeft: '20px' }}>
              {actionError.details.map((d, idx) => <li key={idx}>{d}</li>)}
            </ul>
          )}
        </div>
      )}

      <AuthorManager
        authors={authors}
        onAddAuthor={handleAddAuthor}
        onDeleteAuthor={handleDeleteAuthor}
        busy={isSubmitting}
      />

      <BookForm
        authors={authors}
        editingBook={editingBook}
        onSubmit={handleBookSubmit}
        onCancelEdit={() => setEditingBook(null)}
        isSubmitting={isSubmitting}
      />

      {/* Search & Filter Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
        <input
          type="text"
          placeholder="Search title..."
          value={q}
          onChange={(e) => handleFilterChange(setQ)(e.target.value)}
        />
        <select value={authorFilter} onChange={(e) => handleFilterChange(setAuthorFilter)(e.target.value)}>
          <option value="">All Authors</option>
          {authors.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        <select value={genre} onChange={(e) => handleFilterChange(setGenre)(e.target.value)}>
          <option value="">All Genres</option>
          {GENRES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Filter by tag..."
          value={tagFilter}
          onChange={(e) => handleFilterChange(setTagFilter)(e.target.value)}
        />
        <select value={readFilter} onChange={(e) => handleFilterChange(setReadFilter)(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="true">Read</option>
          <option value="false">Unread</option>
        </select>
        <select value={sort} onChange={(e) => handleFilterChange(setSort)(e.target.value)}>
          <option value="createdAt">Sort: Created</option>
          <option value="title">Sort: Title</option>
          <option value="year">Sort: Year</option>
          <option value="rating">Sort: Rating</option>
        </select>
        <select value={order} onChange={(e) => handleFilterChange(setOrder)(e.target.value)}>
          <option value="asc">Asc</option>
          <option value="desc">Desc</option>
        </select>
      </div>

      {/* Book List */}
      {loading && <p>Loading books...</p>}
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      {!loading && !error && books.length === 0 && <p>No books found.</p>}

      {!loading && !error && books.map((book) => (
        <BookItem
          key={book.id}
          book={book}
          onEdit={setEditingBook}
          onToggleRead={handleToggleRead}
          onRate={handleRate}
          onDelete={handleDeleteBook}
          busy={isSubmitting}
        />
      ))}

      {/* Pagination Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', paddingTop: '12px', borderTop: '1px solid #eee' }}>
        <button disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
          ← Previous
        </button>
        <span>
          Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalCount} total books)
        </span>
        <button disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>
          Next →
        </button>
      </div>
    </div>
  );
}
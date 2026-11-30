import React, { useState, useEffect } from 'react';

const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

export default function BookForm({ authors, editingBook, onSubmit, onCancelEdit, isSubmitting }) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState(2024);
  const [genre, setGenre] = useState('other');
  const [read, setRead] = useState(false);
  const [rating, setRating] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  useEffect(() => {
    if (editingBook) {
      setTitle(editingBook.title);
      setAuthor(editingBook.author?.id || '');
      setYear(editingBook.year);
      setGenre(editingBook.genre);
      setRead(editingBook.read);
      setRating(editingBook.rating ?? '');
      setTagsInput((editingBook.tags || []).join(', '));
    } else {
      setTitle('');
      setAuthor(authors[0]?.id || '');
      setYear(2024);
      setGenre('other');
      setRead(false);
      setRating('');
      setTagsInput('');
    }
  }, [editingBook, authors]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    onSubmit({
      title,
      author,
      year: Number(year),
      genre,
      read,
      rating: read && rating !== '' ? Number(rating) : null,
      tags
    });
  };

  return (
    <form onSubmit={handleSubmit} style={{ padding: '15px', border: '1px solid #ddd', borderRadius: '6px', marginBottom: '20px' }}>
      <h3>{editingBook ? `Edit Book` : 'Add New Book'}</h3>
      <div style={{ display: 'grid', gap: '10px', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))' }}>
        <input type="text" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        
        <select value={author} onChange={(e) => setAuthor(e.target.value)} required>
          <option value="">Select Author...</option>
          {authors.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>

        <input type="number" placeholder="Year" value={year} onChange={(e) => setYear(e.target.value)} required />
        
        <select value={genre} onChange={(e) => setGenre(e.target.value)}>
          {GENRES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Tags (comma-separated)"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
        />

        <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <input
            type="checkbox"
            checked={read}
            onChange={(e) => {
              setRead(e.target.checked);
              if (!e.target.checked) setRating('');
            }}
          />
          Read
        </label>

        <select value={rating} onChange={(e) => setRating(e.target.value)} disabled={!read}>
          <option value="">No Rating</option>
          {[1, 2, 3, 4, 5].map((r) => (
            <option key={r} value={r}>{r} ★</option>
          ))}
        </select>
      </div>

      <div style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : editingBook ? 'Update Book (PUT)' : 'Add Book (POST)'}
        </button>
        {editingBook && (
          <button type="button" onClick={onCancelEdit} disabled={isSubmitting}>Cancel</button>
        )}
      </div>
    </form>
  );
}
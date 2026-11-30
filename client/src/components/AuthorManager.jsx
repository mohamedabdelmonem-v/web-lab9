import React, { useState } from 'react';

export default function AuthorManager({ authors, onAddAuthor, onDeleteAuthor, busy }) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = { name };
    if (born !== '') payload.born = Number(born);
    const success = await onAddAuthor(payload);
    if (success) {
      setName('');
      setBorn('');
    }
  };

  return (
    <section style={{ padding: '12px', border: '1px solid #ddd', borderRadius: '6px', marginBottom: '20px' }}>
      <h3>Manage Authors</h3>
      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <input
          type="text"
          placeholder="Author name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          type="number"
          placeholder="Birth year (optional)"
          value={born}
          onChange={(e) => setBorn(e.target.value)}
        />
        <button type="submit" disabled={busy}>Add Author</button>
      </form>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {authors.map((a) => (
          <span key={a.id} style={{ background: '#edf2f7', padding: '4px 10px', borderRadius: '14px', fontSize: '14px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            {a.name} {a.born ? `(${a.born})` : ''}
            <button
              type="button"
              disabled={busy}
              onClick={() => onDeleteAuthor(a.id)}
              style={{ border: 'none', background: 'transparent', color: '#c53030', cursor: 'pointer', fontWeight: 'bold' }}
              title="Delete author"
            >
              ×
            </button>
          </span>
        ))}
      </div>
    </section>
  );
}
import React, { useState } from 'react';

export default function AuthorManager({ authors, onAddAuthor, onDeleteAuthor, busy }) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editBorn, setEditBorn] = useState('');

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

  const startEdit = (author) => {
    setEditingId(author.id);
    setEditName(author.name);
    setEditBorn(author.born ?? '');
  };

  const handleSaveEdit = async (id) => {
    const payload = { name: editName, born: editBorn === '' ? null : Number(editBorn) };
    const success = await onEditAuthor(id, payload);
    if (success) setEditingId(null);
  };

  return (
    <section style={{ padding: '12px', border: '1px solid #ddd', borderRadius: '6px', marginBottom: '20px' }}>
      <h3>Manage Authors</h3>
      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <input type="text" placeholder="Author name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input type="number" placeholder="Birth year (optional)" value={born} onChange={(e) => setBorn(e.target.value)} />
        <button type="submit" disabled={busy}>Add Author</button>
      </form>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {authors.map((a) => (
          <div key={a.id} style={{ background: '#edf2f7', padding: '5px 10px', borderRadius: '14px', fontSize: '14px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            {editingId === a.id ? (
              <>
                <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} style={{ width: '120px' }} />
                <input type="number" value={editBorn} onChange={(e) => setEditBorn(e.target.value)} style={{ width: '70px' }} />
                <button type="button" disabled={busy} onClick={() => handleSaveEdit(a.id)}>Save</button>
                <button type="button" disabled={busy} onClick={() => setEditingId(null)}>Cancel</button>
              </>
            ) : (
              <>
                <span>{a.name} {a.born ? `(${a.born})` : ''}</span>
                {isAdmin && (
                  <>
                    <button type="button" disabled={busy} onClick={() => startEdit(a)} style={{ fontSize: '12px' }}>Edit</button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onDeleteAuthor(a.id)}
                      style={{ border: 'none', background: 'transparent', color: '#c53030', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                      ×
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
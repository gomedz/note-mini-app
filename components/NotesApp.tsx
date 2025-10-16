// components/NotesApp.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

type Note = {
  id: string;
  user_id: string;
  title: string | null;
  content: string | null;
  created_at: string;
};

export default function NotesApp(): JSX.Element {
  const [email, setEmail] = useState('');
  const [user, setUser] = useState<any | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    // subscribe to auth changes and get current user at mount
    const getUser = async () => {
      const { data } = await supabase.auth.getUser();
      setUser(data?.user ?? null);
    };

    getUser();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      // when user signs in/out, reload notes automatically
      if (session?.user) fetchNotes();
      else setNotes([]);
    });

    // cleanup
    return () => {
      listener?.subscription?.unsubscribe?.();
    };
  }, []);

  const signInWithMagicLink = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ email });
    setLoading(false);
    if (error) alert('Error sending magic link: ' + error.message);
    else alert('Magic link sent to ' + email + '. Check your email to sign in.');
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setNotes([]);
  };

  const fetchNotes = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from<Note>('notes')
      .select('*')
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) {
      console.error(error);
      alert('Error fetching notes: ' + error.message);
      return;
    }
    setNotes(data ?? []);
  };

  useEffect(() => {
    // fetch notes once user is present
    if (user) {
      fetchNotes();
    }
  }, [user]);

  const createNote = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!title && !content) return alert('Add title or content');
    setLoading(true);
    // Important: include user_id on insert so RLS checks match
    const { data, error } = await supabase
      .from('notes')
      .insert([{ user_id: user.id, title, content }])
      .select()
      .single();
    setLoading(false);
    if (error) {
      console.error(error);
      return alert('Error creating note: ' + error.message);
    }
    setTitle(''); setContent('');
    // add to UI
    setNotes(prev => [data as Note, ...prev]);
  };

  const startEdit = (note: Note) => {
    setEditingId(note.id);
    setTitle(note.title ?? '');
    setContent(note.content ?? '');
  };

  const saveEdit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editingId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('notes')
      .update({ title, content })
      .eq('id', editingId)
      .select()
      .single();
    setLoading(false);
    if (error) return alert('Error updating note: ' + error.message);
    setEditingId(null);
    setTitle(''); setContent('');
    // refresh local list (simple replace)
    setNotes(prev => prev.map(n => (n.id === data.id ? (data as Note) : n)));
  };

  const deleteNote = async (id: string) => {
    if (!confirm('Delete this note?')) return;
    setLoading(true);
    const { error } = await supabase.from('notes').delete().eq('id', id);
    setLoading(false);
    if (error) return alert('Error deleting note: ' + error.message);
    setNotes(prev => prev.filter(n => n.id !== id));
  };

  return (
    <div style={{ maxWidth: 720 }}>
      {!user ? (
        <section>
          <h2>Sign in</h2>
          <form onSubmit={signInWithMagicLink}>
            <input
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ padding: 8, width: 300 }}
            />
            <button type="submit" disabled={loading} style={{ marginLeft: 8 }}>
              Send magic link
            </button>
          </form>
          <p style={{ color: '#666', marginTop: 8 }}>
            Use the magic link in your email to sign in.
          </p>
        </section>
      ) : (
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>Signed in as:</strong> {user.email ?? user.id}
            </div>
            <div>
              <button onClick={signOut}>Sign out</button>
            </div>
          </div>

          <hr style={{ margin: '16px 0' }} />

          <form onSubmit={editingId ? saveEdit : createNote}>
            <h3>{editingId ? 'Edit note' : 'Create note'}</h3>
            <input
              placeholder="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ display: 'block', width: '100%', padding: 8, marginBottom: 8 }}
            />
            <textarea
              placeholder="Content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={6}
              style={{ display: 'block', width: '100%', padding: 8 }}
            />
            <div style={{ marginTop: 8 }}>
              <button type="submit" disabled={loading}>
                {editingId ? 'Save' : 'Create'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setTitle('');
                    setContent('');
                  }}
                  style={{ marginLeft: 8 }}
                >
                  Cancel
                </button>
              )}
              <button type="button" onClick={() => fetchNotes()} style={{ marginLeft: 8 }}>
                Refresh
              </button>
            </div>
          </form>

          <hr style={{ margin: '16px 0' }} />

          <h3>Your notes</h3>
          {loading && <div>Loading…</div>}
          {!loading && notes.length === 0 && <div>No notes yet.</div>}
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {notes.map((n) => (
              <li key={n.id} style={{ border: '1px solid #eee', padding: 12, marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div>
                    <strong>{n.title ?? '(no title)'}</strong>
                    <div style={{ color: '#666', fontSize: 12 }}>{new Date(n.created_at).toLocaleString()}</div>
                  </div>
                  <div>
                    <button onClick={() => startEdit(n)} style={{ marginRight: 8 }}>
                      Edit
                    </button>
                    <button onClick={() => deleteNote(n.id)}>Delete</button>
                  </div>
                </div>
                <p style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>{n.content}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

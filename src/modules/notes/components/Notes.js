"use client";

import { useState } from "react";
import { StickyNote, Search, Pencil, Trash2, Copy } from "lucide-react";
import "@/modules/notes/notes.css";
import { useLive } from "@/shared/useLive";
import EmptyState from "@/shared/components/EmptyState";
import { when } from "@/shared/format";

function Note({ pc, note, notify }) {
  const [draft, setDraft] = useState(null); // text while editing

  async function save() {
    const r = await pc.updateNote(note.id, draft);
    if (r.ok) setDraft(null);
    else notify(r.error, true);
  }

  async function remove() {
    const r = await pc.removeNote(note.id);
    if (!r.ok) return notify(r.error, true);
    notify("Note deleted", false, { label: "Undo", run: () => pc.restoreNote(r.note) });
  }

  async function copy() {
    await navigator.clipboard.writeText(note.text);
    notify("Copied");
  }

  if (draft !== null) {
    return (
      <article className="card note editing">
        <textarea
          autoFocus
          className="textarea"
          value={draft}
          maxLength={2000}
          rows={4}
          aria-label="Edit note"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setDraft(null);
            if (e.key === "Enter" && e.ctrlKey) save();
          }}
        />
        <footer>
          <span />
          <button className="btn small" onClick={() => setDraft(null)}>Cancel</button>
          <button className="btn small primary" onClick={save}>Save</button>
        </footer>
      </article>
    );
  }

  return (
    <article className="card note">
      <p>{note.text}</p>
      <footer>
        <small>{when(note.at)}</small>
        <span />
        <button className="btn ghost small icon" onClick={copy} aria-label="Copy note" data-tip="Copy"><Copy size={13} /></button>
        <button className="btn ghost small icon" onClick={() => setDraft(note.text)} aria-label="Edit note" data-tip="Edit"><Pencil size={13} /></button>
        <button className="btn ghost danger small icon" onClick={remove} aria-label="Delete note" data-tip="Delete"><Trash2 size={13} /></button>
      </footer>
    </article>
  );
}

export default function Notes({ pc, notify }) {
  const [notes] = useLive(pc, "notes", pc.listNotes);
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");

  async function add() {
    if (!text.trim()) return;
    const r = await pc.addNote(text);
    if (r.ok) setText("");
    else notify(r.error, true);
  }

  if (notes === null) return null;
  const wanted = query.trim().toLowerCase();
  const shown = [...notes].reverse().filter((n) => n.text.toLowerCase().includes(wanted));

  return (
    <div className="page">
      <section className="card note-composer">
        <textarea
          className="textarea"
          value={text}
          maxLength={2000}
          rows={3}
          placeholder="Write a note…"
          aria-label="New note"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.ctrlKey && add()}
        />
        <footer>
          <span className="small muted"><kbd>Ctrl</kbd> + <kbd>Enter</kbd> saves. Or say “Jarvis, take a note buy milk”.</span>
          <button className="btn primary small" disabled={!text.trim()} onClick={add}>Save note</button>
        </footer>
      </section>

      {notes.length > 0 && (
        <div className="toolbar">
          <label className="field app-search">
            <Search size={15} />
            <input placeholder="Search notes…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <span className="small muted">{shown.length} of {notes.length} notes</span>
        </div>
      )}

      {notes.length === 0 && <EmptyState Icon={StickyNote} title="No notes yet" text="Type your first one above, or say it to Jarvis." />}
      {notes.length > 0 && shown.length === 0 && <p className="muted">No note has “{query}”.</p>}

      <div className="grid notes">
        {shown.map((note) => <Note key={note.id} pc={pc} note={note} notify={notify} />)}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { FolderSearch, Search, FileText, Image, Film, Music, Archive, AppWindow, File, FolderOpen, ExternalLink } from "lucide-react";
import "@/modules/files/files.css";
import EmptyState from "@/shared/components/EmptyState";
import { size, when } from "@/shared/format";

const TYPES = [
  [/\.(pdf|docx?|txt|md|rtf|odt|pptx?|xlsx?|csv)$/i, FileText],
  [/\.(png|jpe?g|gif|webp|bmp|svg|heic)$/i, Image],
  [/\.(mp4|mkv|mov|avi|webm)$/i, Film],
  [/\.(mp3|wav|flac|m4a|ogg)$/i, Music],
  [/\.(zip|rar|7z|tar|gz|iso)$/i, Archive],
  [/\.(exe|msi|lnk|bat|cmd)$/i, AppWindow],
];
const iconFor = (name) => TYPES.find(([re]) => re.test(name))?.[1] ?? File;

export default function Files({ pc, notify, intent }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState(null); // { query, results, partial }
  const [searching, setSearching] = useState(false);
  const latest = useRef(0);

  async function search(words) {
    const wanted = words.trim();
    if (!wanted) return;
    const ticket = ++latest.current;
    setSearching(true);
    const r = await pc.findFiles(wanted);
    if (ticket !== latest.current) return; // a newer search is running
    setFound({ query: wanted, ...r });
    setSearching(false);
  }

  // Jarvis opened this page with something to look for
  useEffect(() => {
    if (!intent?.query) return;
    setQuery(intent.query);
    search(intent.query);
  }, [intent]);

  const report = (r) => !r.ok && notify(r.error, true);

  return (
    <div className="page">
      <form
        className="file-search"
        onSubmit={(e) => {
          e.preventDefault();
          search(query);
        }}
      >
        <label className="field">
          <Search size={16} />
          <input autoFocus value={query} maxLength={100} placeholder="Part of the file name, for example: cv" aria-label="File name" onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button className="btn primary" disabled={!query.trim() || searching}>{searching ? "Searching…" : "Search"}</button>
      </form>

      {!found && !searching && (
        <EmptyState Icon={FolderSearch} title="Find a file" text="Looks in Desktop, Documents, Downloads, Pictures, Music and Videos. You can also say “Jarvis, find my CV”." />
      )}

      {found && (
        <>
          <p className="small muted">
            {found.results.length} result{found.results.length === 1 ? "" : "s"} for “{found.query}”, newest first
            {found.partial && " · there may be more, so try a longer name"}
          </p>
          {found.results.length === 0 ? (
            <EmptyState Icon={FolderSearch} title="Nothing found" text="Try fewer letters or another word. Only file names are searched, not what is inside them." />
          ) : (
            <ul className="card file-list">
              {found.results.map((file) => {
                const Icon = iconFor(file.name);
                return (
                  <li key={file.id}>
                    <span className="tile"><Icon size={16} /></span>
                    <span className="file-names">
                      <b>{file.name}</b>
                      <small>{file.folder}</small>
                    </span>
                    <small className="file-meta">{size(file.bytes / 1024 ** 2)}</small>
                    <small className="file-meta">{when(file.time)}</small>
                    {!file.runnable && (
                      <button className="btn ghost small icon" onClick={async () => report(await pc.openFile(file.id))} aria-label={`Open ${file.name}`} data-tip="Open"><ExternalLink size={14} /></button>
                    )}
                    <button className="btn ghost small icon" onClick={async () => report(await pc.revealFile(file.id))} aria-label={`Show ${file.name} in folder`} data-tip="Show in folder"><FolderOpen size={14} /></button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

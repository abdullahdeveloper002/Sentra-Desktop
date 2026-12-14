"use client";

import { useState } from "react";
import { Search, ArrowUpRight, Plus, Pencil, Trash2, Globe, AppWindow } from "lucide-react";
import "@/modules/apps/apps.css";
import ViewSwitch from "@/shared/components/ViewSwitch";
import { useLive } from "@/shared/useLive";
import { APPS, CATEGORIES } from "@/modules/apps/components/catalog";
import ShortcutEditor from "@/modules/apps/components/ShortcutEditor";

const MINE = "My apps & websites";

// "https://www.youtube.com/" -> "youtube.com"
const site = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

export default function Apps({ pc, notify }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState(() => (localStorage.getItem("apps.view") === "list" ? "list" : "cards"));
  const [shortcuts] = useLive(pc, "shortcuts", pc.listShortcuts);
  const [editing, setEditing] = useState(null); // {} = a new one

  function changeView(next) {
    localStorage.setItem("apps.view", next);
    setView(next);
  }

  const mine = (shortcuts ?? []).map((s) => ({
    id: s.id,
    label: s.name,
    hint: s.kind === "website" ? site(s.target) : "On this laptop",
    Icon: s.kind === "website" ? Globe : AppWindow,
    category: MINE,
    shortcut: s,
  }));
  const all = [...mine, ...APPS];
  const wanted = query.trim().toLowerCase();
  const shown = all.filter((a) => `${a.label} ${a.hint}`.toLowerCase().includes(wanted));

  async function open(app) {
    const r = await (app.shortcut ? pc.openShortcut(app.id) : pc.launch(app.id));
    if (r.ok) notify(`${app.label} opened`);
    else notify(r.error, true);
  }

  async function remove(app) {
    const r = await pc.removeShortcut(app.id);
    if (!r.ok) return notify(r.error, true);
    notify(`“${app.label}” removed`, false, { label: "Undo", run: () => pc.restoreShortcut(app.id) });
  }

  return (
    <div className="page">
      <div className="toolbar">
        <label className="field app-search">
          <Search size={15} />
          <input placeholder="Filter apps…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="apps-toolbar-end">
          <span className="small muted">{shown.length} of {all.length} apps</span>
          <ViewSwitch view={view} onChange={changeView} />
          <button className="btn primary" onClick={() => setEditing({})}><Plus size={15} /> Add</button>
        </div>
      </div>

      {shown.length === 0 && <p className="muted">No app matches “{query}”.</p>}

      {[MINE, ...CATEGORIES].map((category) => {
        const apps = shown.filter((a) => a.category === category);
        const invite = category === MINE && !wanted && apps.length === 0;
        if (!apps.length && !invite) return null;
        return (
          <section key={category}>
            <h2 className="group-title">{category}</h2>
            {invite ? (
              <button className="add-tile" onClick={() => setEditing({})}>
                <Plus size={16} /> Add your own app or website
              </button>
            ) : (
              <div className={view === "list" ? "card app-list" : "grid apps"}>
                {apps.map((app) => (
                  <div key={app.id} className={"app-item" + (app.shortcut ? " own" : "")}>
                    <button className="app" onClick={() => open(app)}>
                      <span className="app-icon"><app.Icon size={17} /></span>
                      <span className="app-text">
                        <b>{app.label}</b>
                        <small>{app.hint}</small>
                      </span>
                      {!app.shortcut && <ArrowUpRight size={15} className="app-go" />}
                    </button>
                    {app.shortcut && (
                      <span className="app-actions">
                        <button className="btn ghost small icon" onClick={() => setEditing(app.shortcut)} aria-label={`Edit ${app.label}`} data-tip="Edit"><Pencil size={13} /></button>
                        <button className="btn ghost danger small icon" onClick={() => remove(app)} aria-label={`Remove ${app.label}`} data-tip="Remove"><Trash2 size={13} /></button>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}

      {editing && <ShortcutEditor pc={pc} notify={notify} shortcut={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </div>
  );
}

"use client";

// The bell in the top bar. Timers, reminders and battery / memory warnings land here
// (not in the Jarvis chat). A click opens the page that goes with it. The last 50 are remembered after the app is closed.

import { useEffect, useRef, useState } from "react";
import { Bell, ChevronRight, Timer, TriangleAlert } from "lucide-react";
import "@/modules/notifications/notifications.css";
import { when } from "@/shared/format";

const KEY = "notifications";
const MAX = 50;
const ICONS = { timer: Timer, warning: TriangleAlert };

function readSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list.filter((n) => n && typeof n.text === "string") : [];
  } catch {
    return [];
  }
}

export default function NotificationBell({ pc, onNavigate }) {
  const [items, setItems] = useState(readSaved);
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;
  const box = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  useEffect(
    () =>
      pc.onEvent((event) => {
        if (event.type !== "say") return;
        const item = { id: crypto.randomUUID(), text: event.text, kind: event.kind, page: event.page, at: Date.now(), read: openRef.current };
        setItems((list) => [item, ...list].slice(0, MAX));
      }),
    [pc]
  );

  useEffect(() => {
    if (!open) return;
    const onPointer = (e) => !box.current.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (!open) setItems((list) => list.map((n) => ({ ...n, read: true })));
    setOpen(!open);
  }

  const unread = items.filter((n) => !n.read).length;
  const label = unread ? `Notifications, ${unread} new` : "Notifications";

  return (
    <div className="bell" ref={box}>
      <button ref={button} type="button" className="btn icon" aria-label={label} aria-expanded={open} data-tip={open ? undefined : "Notifications"} onClick={toggle}>
        <Bell size={16} />
        {unread > 0 && <span className="bell-count">{unread > 9 ? "9+" : unread}</span>}
      </button>

      {open && (
        <section className="bell-panel" aria-label="Notifications">
          <header>
            <h2>Notifications</h2>
            {items.length > 0 && <button className="btn ghost small" onClick={() => setItems([])}>Clear all</button>}
          </header>
          {items.length === 0 ? (
            <p className="bell-empty">Nothing yet. Timers, reminders and warnings show up here.</p>
          ) : (
            <ul>
              {items.map((n) => {
                const Icon = ICONS[n.kind] ?? Bell;
                return (
                  <li key={n.id} className={n.kind === "warning" ? "warning" : ""}>
                    <button
                      disabled={!n.page}
                      onClick={() => {
                        onNavigate(n.page);
                        setOpen(false);
                      }}
                    >
                      <Icon size={15} />
                      <span>
                        {n.text}
                        <small>{when(n.at)}</small>
                      </span>
                      {n.page && <ChevronRight size={14} className="bell-go" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

"use client";

// Ctrl + K: one box to jump to a page, open an app, run a quick action,
// or hand any sentence to Jarvis.

import { useEffect, useRef, useState } from "react";
import { Search, Lock, VolumeX, Camera, Mic, AudioLines, CornerDownLeft, Zap, Globe, AppWindow } from "lucide-react";
import "@/modules/palette/palette.css";
import { APPS } from "@/modules/apps/components/catalog";
import { useJarvis } from "@/modules/assistant/components/JarvisProvider";
import { useLive } from "@/shared/useLive";

export default function CommandPalette({ pc, pages, notify, onNavigate, onClose }) {
  const jarvis = useJarvis();
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(0);
  const [routines] = useLive(pc, "routines", pc.listRoutines);
  const [shortcuts] = useLive(pc, "shortcuts", pc.listShortcuts);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  async function result(promise, doneText) {
    const r = await promise;
    if (r.ok) notify(doneText);
    else if (r.error !== "Cancelled") notify(r.error ?? "That didn't work", true);
  }

  const listening = jarvis.listen === "listening" || jarvis.listen === "starting";
  const items = [
    ...pages.map((p) => ({ group: "Go to", label: p.label, Icon: p.Icon, run: () => onNavigate(p.id) })),
    { group: "Actions", label: listening ? "Turn the microphone off" : "Turn the microphone on", Icon: Mic, run: jarvis.toggleListening },
    { group: "Actions", label: "Lock the screen", Icon: Lock, run: () => result(pc.power("lock"), "Locked") },
    { group: "Actions", label: "Mute or unmute sound", Icon: VolumeX, run: () => result(pc.volume("togglemute"), "Sound changed") },
    {
      group: "Actions",
      label: "Take a screenshot",
      Icon: Camera,
      run: () => result(pc.command("take a screenshot", []).then((r) => r.results?.[0] ?? { ok: false }), "Screenshot saved in Pictures"),
    },
    ...(routines ?? []).map((r) => ({ group: "Routines", label: `Start ${r.name}`, Icon: Zap, run: () => result(pc.runRoutine(r.id), `${r.name} is on`) })),
    ...(shortcuts ?? []).map((s) => ({ group: "Open app", label: s.name, Icon: s.kind === "website" ? Globe : AppWindow, run: () => result(pc.openShortcut(s.id), `${s.name} opened`) })),
    ...APPS.map((a) => ({ group: "Open app", label: a.label, Icon: a.Icon, run: () => result(pc.launch(a.id), `${a.label} opened`) })),
  ];

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((item) => words.every((w) => `${item.group} ${item.label}`.toLowerCase().includes(w)));
  if (words.length) {
    shown.push({
      group: "Jarvis",
      label: `Ask Jarvis: “${query.trim()}”`,
      Icon: AudioLines,
      run: () => {
        onNavigate("jarvis");
        jarvis.send(query);
      },
    });
  }
  const current = Math.min(picked, shown.length - 1);

  useEffect(() => {
    dialog.current.querySelector(".picked")?.scrollIntoView({ block: "nearest" });
  }, [current]);

  function choose(item) {
    onClose();
    item.run();
  }

  function onKeyDown(e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setPicked((current + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if (e.key === "Enter" && shown[current]) {
      e.preventDefault();
      choose(shown[current]);
    }
  }

  return (
    <dialog ref={dialog} className="palette" aria-label="Search" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <div className="palette-box">
        <div className="palette-input">
          <Search size={16} />
          <input
            autoFocus
            value={query}
            placeholder="Search pages, apps and actions…"
            aria-label="Search pages, apps and actions"
            onChange={(e) => {
              setQuery(e.target.value);
              setPicked(0);
            }}
            onKeyDown={onKeyDown}
          />
          <kbd>Esc</kbd>
        </div>

        <ul>
          {shown.map((item, i) => (
            <li key={item.group + item.label + i}>
              {item.group !== shown[i - 1]?.group && <div className="palette-group">{item.group}</div>}
              <button className={i === current ? "picked" : ""} onMouseMove={() => setPicked(i)} onClick={() => choose(item)}>
                <item.Icon size={15} />
                <span>{item.label}</span>
                {i === current && <CornerDownLeft size={13} />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}

"use client";

import { useState } from "react";
import { Zap, Plus, Play, Pencil, Trash2, Volume2, Sun, AppWindow, Globe, Mic } from "lucide-react";
import "@/modules/routines/routines.css";
import { APPS } from "@/modules/apps/components/catalog";
import { useLive } from "@/shared/useLive";
import Modal from "@/shared/components/Modal";
import EmptyState from "@/shared/components/EmptyState";
import Switch from "@/shared/components/Switch";
import Slider from "@/shared/components/Slider";

// everything a routine can open: the built-in apps and the person's own shortcuts
const openable = (shortcuts) => [
  ...APPS.map((a) => ({ id: a.id, label: a.label, Icon: a.Icon })),
  ...shortcuts.map((s) => ({ id: s.id, label: s.name, Icon: s.kind === "website" ? Globe : AppWindow })),
];

function Editor({ pc, routine, choices, onClose }) {
  const [name, setName] = useState(routine?.name ?? "");
  const [open, setOpen] = useState(routine?.open ?? []);
  const [useVolume, setUseVolume] = useState(routine ? routine.volume !== null : false);
  const [volume, setVolume] = useState(routine?.volume ?? 30);
  const [useBrightness, setUseBrightness] = useState(routine ? routine.brightness !== null : false);
  const [brightness, setBrightness] = useState(routine?.brightness ?? 70);
  const [error, setError] = useState("");

  const toggle = (id) => setOpen((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  async function save() {
    const r = await pc.saveRoutine({
      id: routine?.id,
      name,
      open,
      volume: useVolume ? volume : null,
      brightness: useBrightness ? brightness : null,
    });
    if (r.ok) onClose();
    else setError(r.error);
  }

  return (
    <Modal
      title={routine ? "Edit routine" : "New routine"}
      description="Choose what should happen when it starts."
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary">Save routine</button>
        </>
      }
    >
      <label className="form-row">
        <span>Name</span>
        <span className="field">
          <input autoFocus value={name} maxLength={40} placeholder="Study time" onChange={(e) => setName(e.target.value)} />
        </span>
        <small>You will say: “Jarvis, start {name.trim() || "study time"}”</small>
      </label>

      <div className="form-row">
        <span>Open these</span>
        <div className="pill-row">
          {choices.map(({ id, label, Icon }) => (
            <button type="button" key={id} className="chip" aria-pressed={open.includes(id)} onClick={() => toggle(id)}>
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="step">
        <div><b>Set the volume</b>{useVolume && <span className="mono">{volume}%</span>}</div>
        <Switch on={useVolume} onChange={setUseVolume} label="Set the volume" />
        {useVolume && <Slider value={volume} onChange={setVolume} label="Volume" />}
      </div>
      <div className="step">
        <div><b>Set the brightness</b>{useBrightness && <span className="mono">{brightness}%</span>}</div>
        <Switch on={useBrightness} onChange={setUseBrightness} label="Set the brightness" />
        {useBrightness && <Slider min={5} value={brightness} onChange={setBrightness} label="Brightness" />}
      </div>
    </Modal>
  );
}

export default function Routines({ pc, notify }) {
  const [routines] = useLive(pc, "routines", pc.listRoutines);
  const [shortcuts] = useLive(pc, "shortcuts", pc.listShortcuts);
  const [editing, setEditing] = useState(null); // {} = new one
  const [running, setRunning] = useState("");
  const choices = openable(shortcuts ?? []);

  async function run(routine) {
    setRunning(routine.id);
    const r = await pc.runRoutine(routine.id);
    setRunning("");
    if (!r.ok) notify(r.error, true);
    else if (r.failed.length) notify(`${r.name} started. Not done: ${r.failed.join(", ")}`, true);
    else notify(`${r.name} is on`);
  }

  async function remove(routine) {
    const r = await pc.removeRoutine(routine.id);
    if (!r.ok) return notify(r.error, true);
    notify(`“${routine.name}” deleted`, false, { label: "Undo", run: () => pc.restoreRoutine(routine.id) });
  }

  if (routines === null) return null;

  return (
    <div className="page">
      <div className="toolbar">
        <p className="muted small">Start a routine here, or say its name to Jarvis.</p>
        <button className="btn primary" onClick={() => setEditing({})}><Plus size={15} /> New routine</button>
      </div>

      {routines.length === 0 && (
        <EmptyState Icon={Zap} title="No routines yet" text="A routine opens your apps and sets the sound in one go.">
          <button className="btn primary" onClick={() => setEditing({})}><Plus size={15} /> New routine</button>
        </EmptyState>
      )}

      <div className="grid routines">
        {routines.map((routine) => (
          <article key={routine.id} className="card routine">
            <header>
              <span className="tile"><Zap size={17} /></span>
              <div>
                <h2>{routine.name}</h2>
                <p><Mic size={11} /> “Jarvis, start {routine.name.toLowerCase()}”</p>
              </div>
            </header>
            <ul>
              {routine.open.map((id) => {
                const item = choices.find((c) => c.id === id);
                return item && <li key={id}><item.Icon size={13} /> {item.label}</li>;
              })}
              {routine.volume !== null && <li><Volume2 size={13} /> Volume {routine.volume}%</li>}
              {routine.brightness !== null && <li><Sun size={13} /> Brightness {routine.brightness}%</li>}
            </ul>
            <footer>
              <button className="btn primary small" disabled={running === routine.id} onClick={() => run(routine)}>
                <Play size={13} /> {running === routine.id ? "Starting…" : "Start"}
              </button>
              <span />
              <button className="btn ghost small icon" onClick={() => setEditing(routine)} aria-label={`Edit ${routine.name}`} data-tip="Edit"><Pencil size={14} /></button>
              <button className="btn ghost danger small icon" onClick={() => remove(routine)} aria-label={`Delete ${routine.name}`} data-tip="Delete"><Trash2 size={14} /></button>
            </footer>
          </article>
        ))}
      </div>

      {editing && <Editor pc={pc} routine={editing.id ? editing : null} choices={choices} onClose={() => setEditing(null)} />}
    </div>
  );
}

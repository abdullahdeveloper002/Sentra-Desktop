"use client";

import { useEffect, useState } from "react";
import { Timer, BellRing, Power, X, Play } from "lucide-react";
import "@/modules/timers/timers.css";
import { useLive } from "@/shared/useLive";
import EmptyState from "@/shared/components/EmptyState";
import Meter from "@/shared/components/Meter";

const PRESETS = [1, 5, 10, 25, 60];
const LATER = [15, 30, 60, 120];
const ACTIONS = [["shutdown", "Shut down"], ["restart", "Restart"], ["sleep", "Sleep"]];
const span = (minutes) => (minutes >= 60 ? `${minutes / 60} h` : `${minutes} min`);

// 3725 seconds -> "1:02:05"
function clock(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

function Running({ item, now, onCancel }) {
  const left = Math.max(0, Math.ceil((item.endsAt - now) / 1000));
  const power = item.kind === "power";
  const Icon = power ? Power : item.label ? BellRing : Timer;
  return (
    <article className={"card running" + (power ? " power" : "")}>
      <header>
        <span className="tile"><Icon size={16} /></span>
        <div>
          <h2>{item.label || "Timer"}</h2>
          <p>at {new Date(item.endsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>
        </div>
        <button className="btn ghost danger small icon" onClick={onCancel} aria-label={`Cancel ${item.label || "timer"}`} data-tip="Cancel"><X size={15} /></button>
      </header>
      <div className="countdown mono">{clock(left)}</div>
      <Meter percent={(left / item.seconds) * 100} tone={power ? "warn" : ""} label="Time left" />
    </article>
  );
}

export default function Timers({ pc, notify }) {
  const [timers] = useLive(pc, "timers", pc.listTimers);
  const [minutes, setMinutes] = useState("15");
  const [label, setLabel] = useState("");
  const [action, setAction] = useState("shutdown");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  async function start(mins, text = "") {
    const r = await pc.startTimer(Math.round(mins * 60), text);
    setNow(Date.now());
    if (r.ok) setLabel("");
    else notify(r.error, true);
  }

  async function later(mins) {
    const r = await pc.schedulePower(action, mins * 60);
    setNow(Date.now());
    if (r.ok) notify("Scheduled");
    else if (r.error !== "Cancelled") notify(r.error, true);
  }

  async function cancel(id) {
    const r = await pc.cancelTimer(id);
    if (!r.ok) notify(r.error, true);
  }

  const custom = Number(minutes);
  const valid = custom > 0 && custom <= 1440;

  return (
    <div className="page">
      <div className="grid timer-forms">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>New timer</h2>
              <p>Jarvis tells you when time is up</p>
            </div>
          </div>
          <div className="preset-row">
            {PRESETS.map((m) => <button key={m} className="chip" onClick={() => start(m, label)}>{span(m)}</button>)}
          </div>
          <form
            className="custom"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) start(custom, label);
            }}
          >
            <span className="field minutes">
              <input inputMode="numeric" value={minutes} aria-label="Minutes" onChange={(e) => setMinutes(e.target.value.replace(/\D/g, "").slice(0, 4))} />
              min
            </span>
            <span className="field">
              <input value={label} maxLength={120} placeholder="Remind me to… (optional)" aria-label="Reminder text" onChange={(e) => setLabel(e.target.value)} />
            </span>
            <button className="btn primary" disabled={!valid}><Play size={14} /> Start</button>
          </form>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Later</h2>
              <p>Shut down, restart or sleep after a while</p>
            </div>
          </div>
          <div className="segmented" role="group" aria-label="What to do">
            {ACTIONS.map(([value, text]) => (
              <button key={value} className={action === value ? "active" : ""} aria-pressed={action === value} onClick={() => setAction(value)}>{text}</button>
            ))}
          </div>
          <div className="preset-row later">
            {LATER.map((m) => <button key={m} className="chip" onClick={() => later(m)}>in {span(m)}</button>)}
          </div>
          <p className="small muted">You are asked to confirm. A warning comes one minute before.</p>
        </section>
      </div>

      <h2 className="group-title">Running</h2>
      {timers?.length === 0 && <EmptyState Icon={Timer} title="Nothing is counting down" text="Start one above, or say “Jarvis, set a timer for 5 minutes”." />}
      <div className="grid running-list">
        {timers?.map((item) => <Running key={item.id} item={item} now={now} onCancel={() => cancel(item.id)} />)}
      </div>
    </div>
  );
}

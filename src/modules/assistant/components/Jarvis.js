"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUp, Mic, MicOff, Volume2, Square, AudioLines, Play, Check, X,
  Activity, Timer, Camera, StickyNote, AppWindow, HelpCircle, ShieldCheck,
  ChevronLeft, ChevronRight, VolumeX, Zap,
} from "lucide-react";
import { useJarvis } from "@/modules/assistant/components/JarvisProvider";
import Slider from "@/shared/components/Slider";
import Dropdown from "@/shared/components/Dropdown";
import "@/modules/assistant/assistant.css";

const STARTERS = [
  { Icon: Activity, title: "Check my laptop", text: "What's my system status?" },
  { Icon: Timer, title: "Start a timer", text: "Set a timer for 1 minute" },
  { Icon: Camera, title: "Take a screenshot", text: "Take a screenshot" },
  { Icon: AppWindow, title: "Open an app", text: "Open Notepad" },
];

const CHIPS = [
  { Icon: Activity, text: "System status" },
  { Icon: HelpCircle, text: "What can you do?" },
  { Icon: StickyNote, text: "Read my notes" },
  { Icon: Zap, text: "Start work mode" },
  { Icon: Camera, text: "Take a screenshot" },
  { Icon: Timer, text: "Set a timer for 5 minutes" },
];

function stateOf(j) {
  if (j.speaking) return { orb: "speaking", title: "Speaking", hint: "Jarvis is replying." };
  if (j.busy) return { orb: "thinking", title: "Working on it", hint: "One moment." };
  if (j.listen === "starting") return { orb: "thinking", title: "Starting microphone", hint: "This takes a few seconds." };
  if (j.listen === "listening") {
    return {
      orb: "listening",
      title: "Listening",
      hint: j.mode === "wake" ? "Start with “Jarvis…”" : "Say any command.",
    };
  }
  return { orb: "idle", title: "Microphone off", hint: "Press the circle or Ctrl + Alt + J." };
}

export default function Jarvis({ ai }) {
  const j = useJarvis();
  const [input, setInput] = useState("");
  const [panelOpen, setPanelOpen] = useState(() => localStorage.getItem("voicePanel") !== "closed");
  const showPanel = (open) => {
    localStorage.setItem("voicePanel", open ? "open" : "closed");
    setPanelOpen(open);
  };
  const endRef = useRef(null);
  const fresh = j.messages.length === 1; // only the welcome so far

  useEffect(() => {
    if (!fresh) endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [j.messages, j.busy, fresh]);

  const state = stateOf(j);
  const on = j.listen === "listening" || j.listen === "starting";
  const smart = ai?.running && ai.model;

  function submit(e) {
    e.preventDefault();
    if (j.busy || !input.trim()) return;
    j.send(input);
    setInput("");
  }

  return (
    <div className="page fill">
      <div className={"jarvis-grid" + (panelOpen ? "" : " closed")}>
        <section className="card chat">
          <div className="messages">
            {fresh ? (
              <div className="welcome">
                <span className="welcome-icon"><AudioLines size={22} /></span>
                <h2>How can I help?</h2>
                <p className="muted">Say “Jarvis” and a command, type it below, or start with one of these.</p>
                <div className="starters">
                  {STARTERS.map(({ Icon, title, text }) => (
                    <button key={title} disabled={j.busy} onClick={() => j.send(text)}>
                      <Icon size={17} />
                      <span>
                        <b>{title}</b>
                        <small>“{text}”</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              j.messages.slice(1).map((m, i) => (
                <div key={i} className={"msg " + m.role}>
                  {m.role === "assistant" && <span className="avatar"><AudioLines size={14} /></span>}
                  <div className="bubble">
                    {m.text}
                    {m.results?.length > 0 && (
                      <div className="msg-results">
                        {m.results.map((r, k) => (
                          <span key={k} className={"badge " + (r.ok ? "good" : "danger")}>
                            {r.ok ? <Check size={11} /> : <X size={11} />} {r.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            {j.busy && (
              <div className="msg assistant">
                <span className="avatar"><AudioLines size={14} /></span>
                <div className="bubble typing" aria-label="Working"><i /><i /><i /></div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="composer-area">
            {!fresh && (
              <div className="chips">
                {CHIPS.map(({ Icon, text }) => (
                  <button key={text} className="btn small" disabled={j.busy} onClick={() => j.send(text)}>
                    <Icon size={13} /> {text}
                  </button>
                ))}
              </div>
            )}
            <form className="composer" onSubmit={submit}>
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask Jarvis to do something…" aria-label="Command" />
              <button type="button" className={"btn icon ghost" + (on ? " live" : "")} onClick={j.toggleListening} aria-label={on ? "Stop listening" : "Start listening"}>
                {on ? <Mic size={16} /> : <MicOff size={16} />}
              </button>
              <button type="submit" className="btn icon primary" disabled={j.busy || !input.trim()} aria-label="Send">
                <ArrowUp size={16} />
              </button>
            </form>
          </div>
        </section>

        <aside className="card voice">
          {/* the thin strip shown when the panel is closed */}
          <div className="voice-rail">
            <button className="btn ghost icon" onClick={() => showPanel(true)} aria-label="Open voice panel" data-tip="Open voice panel">
              <ChevronLeft size={17} strokeWidth={2.5} />
            </button>
            <button className={"btn icon" + (on ? " primary" : "")} onClick={j.toggleListening} aria-label={state.title} data-tip={state.title}>
              {on ? <Mic size={16} /> : <MicOff size={16} />}
            </button>
            {j.volume && (j.volume.muted || j.volume.level === 0) && (
              <button className="btn icon muted-warning" onClick={j.unmute} aria-label="Unmute" data-tip="Speakers are muted. Unmute">
                <VolumeX size={16} />
              </button>
            )}
          </div>

          <button className="btn ghost small icon voice-close" onClick={() => showPanel(false)} aria-label="Close voice panel" data-tip="Close voice panel">
            <ChevronRight size={16} strokeWidth={2.5} />
          </button>

          <div className="voice-state">
            <button className={"orb " + state.orb} onClick={j.toggleListening} aria-label={on ? "Stop listening" : "Start listening"}>
              <span className="core">{j.speaking ? <AudioLines size={26} /> : on ? <Mic size={26} /> : <MicOff size={26} />}</span>
            </button>
            <b>{state.title}</b>
            <span className="small muted">{state.hint}</span>
            {j.speaking && (
              <button className="btn small" onClick={j.stopSpeaking}><Square size={12} /> Stop talking</button>
            )}
          </div>

          {j.listen === "error" && <p className="notice">{j.problem} Check Windows Settings → Privacy → Microphone.</p>}

          {j.volume && (j.volume.muted || j.volume.level === 0) && (
            <div className="notice">
              <span>Speakers are muted.</span>
              <button className="btn small" onClick={j.unmute}><Volume2 size={13} /> Unmute</button>
            </div>
          )}

          {j.heard && (
            <p className="heard">
              <span>Last heard{j.heard.ignored ? " (not sure, ignored)" : ""}</span>
              “{j.heard.text}”
            </p>
          )}

          <div className="voice-settings">
            <div className="setting">
              <span className="label">Respond to</span>
              <div className="segmented">
                <button className={j.mode === "wake" ? "active" : ""} onClick={() => j.changeMode("wake")}>“Jarvis”</button>
                <button className={j.mode === "always" ? "active" : ""} onClick={() => j.changeMode("always")}>Everything</button>
              </div>
            </div>

            <div className="setting row">
              <span className="label">Spoken replies</span>
              <button className="switch" role="switch" aria-checked={j.speakOn} aria-label="Spoken replies" onClick={() => j.setSpeakOn(!j.speakOn)} />
            </div>

            <div className="setting">
              <span className="label">Voice</span>
              <div className="voice-pick">
                <Dropdown
                  label="Voice"
                  value={j.voiceName}
                  onChange={j.setVoiceName}
                  options={[{ value: "", label: "Automatic" }, ...j.voices.map((v) => ({ value: v.name, label: v.name.replace("Microsoft ", "").split(" - ")[0] }))]}
                />
                <button className="btn icon" data-tip="Test voice" aria-label="Test voice" onClick={() => j.speak("At your service. All systems are ready.")}>
                  <Play size={14} />
                </button>
              </div>
            </div>

            <div className="setting">
              <span className="label">Speed <span className="mono muted">{j.rate.toFixed(2)}×</span></span>
              <Slider min={0.7} max={1.5} step={0.01} value={j.rate} onChange={j.setRate} label="Speaking speed" />
            </div>
          </div>

          <p className="voice-foot" data-tip={smart ? undefined : "Install Ollama if you want Jarvis to chat freely"}>
            <ShieldCheck size={13} />
            Voice stays on this laptop · {smart ? ai.model : "Built-in commands"}
          </p>
        </aside>
      </div>
    </div>
  );
}

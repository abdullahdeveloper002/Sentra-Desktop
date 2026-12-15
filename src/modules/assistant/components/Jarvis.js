"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUp, Mic, MicOff, Volume2, Square, AudioLines, Play, Check, X,
  Activity, Timer, Camera, StickyNote, AppWindow, HelpCircle, ShieldCheck,
  Zap, SlidersHorizontal, Download, Trash2, Eraser,
} from "lucide-react";
import { useJarvis } from "@/modules/assistant/components/JarvisProvider";
import Slider from "@/shared/components/Slider";
import Dropdown from "@/shared/components/Dropdown";
import Switch from "@/shared/components/Switch";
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
  if (j.transcribing) return { orb: "thinking", title: "Understanding", hint: "One moment." };
  if (j.listen === "starting") return { orb: "thinking", title: "Starting microphone", hint: "This takes a few seconds." };
  if (j.listen === "listening") {
    return {
      orb: "listening",
      title: "Listening",
      hint: j.mode === "wake" ? "Start with “Jarvis…”" : "Say any command.",
    };
  }
  return { orb: "idle", title: "How can I help?", hint: "Press the circle or Ctrl + Alt + J to talk, or type below." };
}

// Whisper (listens) and Piper (speaks): a one-time download, then it works offline.
function NaturalVoice({ j }) {
  const { pack } = j;
  if (!pack) return null; // an app that is only half updated has nothing to show
  const size = `${pack.megabytes} MB`;

  if (pack.installing) {
    return (
      <div className="setting">
        <span className="label">Natural voice</span>
        <div className="meter" role="progressbar" aria-valuenow={pack.percent} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${pack.percent}%` }} /></div>
        <div className="pack-line">
          <span className="muted small">{pack.label || "Starting"} · {pack.percent}%</span>
          <button className="btn small" onClick={j.cancelPack}>Cancel</button>
        </div>
      </div>
    );
  }

  if (!pack.installed) {
    return (
      <div className="setting">
        <span className="label">Natural voice</span>
        <p className="muted small">Jarvis understands you better and speaks like a person. One download of {size}, then it works offline.</p>
        {pack.error && <p className="notice">{pack.error}</p>}
        <button className="btn small primary" onClick={j.installPack}><Download size={13} /> {pack.error ? "Try again" : `Download (${size})`}</button>
      </div>
    );
  }

  return (
    <div className="setting">
      <div className="setting row">
        <span className="label">Natural voice</span>
        <Switch on={j.better} label="Natural voice" onChange={j.setBetter} />
      </div>
      {j.better && j.betterProblem && <p className="notice">{j.betterProblem}</p>}
      <div className="pack-line">
        <span className="muted small">{j.better ? "Whisper listens, Piper speaks." : "Off: the Windows voice is used."}</span>
        <button className="btn small ghost" onClick={j.removePack} data-tip={`Frees ${size}`}><Trash2 size={12} /> Remove</button>
      </div>
    </div>
  );
}

// The assistant screen: one big voice circle in the middle, a text box under it.
// Voice settings live in a small panel that opens from the button at the top right.
export default function Jarvis({ pc }) {
  const j = useJarvis();
  const [ai, setAi] = useState(null); // only shown in the voice settings, so only asked for there
  const [input, setInput] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const endRef = useRef(null);
  const gearRef = useRef(null);
  const drawerRef = useRef(null);
  const fresh = j.messages.length === 1; // only the welcome so far

  useEffect(() => {
    if (!fresh) endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [j.messages, j.busy, fresh]);

  useEffect(() => {
    if (!settingsOpen) return;
    pc.aiStatus().then(setAi).catch(() => {});
    const onKey = (e) => e.key === "Escape" && setSettingsOpen(false);
    // a click anywhere else closes the panel (the button itself toggles it)
    const onPointer = (e) => {
      if (drawerRef.current?.contains(e.target) || gearRef.current?.contains(e.target)) return;
      setSettingsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [pc, settingsOpen]);

  const state = stateOf(j);
  const on = j.listen === "listening" || j.listen === "starting";
  const smart = ai?.running && ai.model;
  const speakersMuted = j.volume && (j.volume.muted || j.volume.level === 0);

  function submit(e) {
    e?.preventDefault();
    if (j.busy || !input.trim()) return;
    j.send(input);
    setInput("");
  }

  return (
    <div className={"page fill assistant " + (fresh ? "fresh" : "talking")}>
      <button
        ref={gearRef}
        className={"btn ghost icon assist-gear" + (settingsOpen ? " open" : "")}
        onClick={() => setSettingsOpen((v) => !v)}
        aria-label="Voice settings"
        aria-expanded={settingsOpen}
        data-tip="Voice settings"
      >
        <SlidersHorizontal size={16} />
      </button>

      {settingsOpen && (
        <aside ref={drawerRef} className="card voice-drawer" aria-label="Voice settings">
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
              <Switch on={j.speakOn} label="Spoken replies" onChange={j.setSpeakOn} />
            </div>

            <NaturalVoice j={j} />

            <div className="setting">
              <span className="label">Voice</span>
              <div className="voice-pick">
                {j.useBetter ? (
                  <span className="field-text">Alan · British</span>
                ) : (
                  <Dropdown
                    label="Voice"
                    value={j.voiceName}
                    onChange={j.setVoiceName}
                    options={[{ value: "", label: "Automatic" }, ...j.voices.map((v) => ({ value: v.name, label: v.name.replace("Microsoft ", "").split(" - ")[0] }))]}
                  />
                )}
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

          <button
            className="btn small clear-chat"
            disabled={fresh || j.busy}
            onClick={() => {
              j.clearChat();
              setSettingsOpen(false);
            }}
          >
            <Eraser size={13} /> Clear chat
          </button>

          <p className="voice-foot" data-tip={smart ? undefined : "Install Ollama if you want Jarvis to chat freely"}>
            <ShieldCheck size={13} />
            Voice stays on this laptop · {smart ? ai.model : "Built-in commands"}
          </p>
        </aside>
      )}

      <section className="stage">
        <button
          className={"orb " + state.orb}
          onClick={j.toggleListening}
          aria-label={on ? "Stop listening" : "Start listening"}
          data-tip={on ? "Stop listening" : "Start listening"}
        >
          <span className="core">
            {j.speaking ? <AudioLines size={fresh ? 38 : 20} /> : on ? <Mic size={fresh ? 38 : 20} /> : <MicOff size={fresh ? 38 : 20} />}
          </span>
        </button>

        <div className="stage-text">
          <h2>{state.title}</h2>
          <p className="muted">{state.hint}</p>
          {j.speaking && (
            <button className="btn small" onClick={j.stopSpeaking}><Square size={12} /> Stop talking</button>
          )}
        </div>

        {j.listen === "error" && <p className="notice">{j.problem} Check Windows Settings → Privacy → Microphone.</p>}
        {speakersMuted && (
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

        {fresh && (
          <div className="starters">
            {STARTERS.map(({ Icon, title, text }) => (
              <button key={title} disabled={j.busy} onClick={() => j.send(text)} data-tip={`“${text}”`}>
                <Icon size={15} /> {title}
              </button>
            ))}
          </div>
        )}
      </section>

      {!fresh && (
        <div className="messages">
          <div className="thread">
            {j.messages.slice(1).map((m, i) => (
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
            ))}
            {j.busy && (
              <div className="msg assistant">
                <span className="avatar"><AudioLines size={14} /></span>
                <div className="bubble typing" aria-label="Working"><i /><i /><i /></div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        </div>
      )}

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
          <textarea
            rows={1}
            maxLength={1000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends, Shift + Enter starts a new line
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              submit();
            }}
            placeholder="Ask Jarvis to do something…"
            aria-label="Command"
          />
          <button type="button" className={"btn icon ghost" + (on ? " live" : "")} onClick={j.toggleListening} aria-label={on ? "Stop listening" : "Start listening"}>
            {on ? <Mic size={16} /> : <MicOff size={16} />}
          </button>
          <button type="submit" className="btn icon primary" disabled={j.busy || !input.trim()} aria-label="Send">
            <ArrowUp size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}

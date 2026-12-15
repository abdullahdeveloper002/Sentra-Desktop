"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Maximize2, Square, X } from "lucide-react";
import Composer from "@/modules/assistant/components/Composer";
import ConfirmDialog from "@/shared/components/ConfirmDialog";
import { useAppearance } from "@/shared/appearance";
import "@/modules/assistant/assistant.css";
import "@/modules/assistant/mini.css";

const ASKING_HEIGHT = 300; // room for the Yes / Cancel question

function statusOf(s) {
  if (s.speaking) return "Speaking";
  if (s.busy) return "Working on it…";
  if (s.transcribing) return "Understanding…";
  if (s.listen === "starting") return "Starting microphone…";
  if (s.listen === "listening") return s.mode === "wake" ? "Listening. Start with “Jarvis…”" : "Listening";
  if (s.listen === "error") return "The microphone has a problem";
  return "Ready";
}

// The small Jarvis. The conversation itself lives in the main window (JarvisProvider).
export default function MiniJarvis({ pc }) {
  useAppearance(); // same theme and colour as the main window
  const [state, setState] = useState({});
  const [asking, setAsking] = useState(false);
  const input = useRef(null);
  const box = useRef(null);

  useEffect(() => {
    pc.miniState().then((s) => s && setState(s));
    input.current.focus();
    return pc.onEvent((event) => {
      if (event.type === "mini-state") setState(event.state);
      if (event.type === "mini-shown") input.current?.focus();
    });
  }, [pc]);

  // the window is always exactly as tall as what is in it
  useEffect(() => {
    const fit = () => pc.miniResize(asking ? ASKING_HEIGHT : box.current.offsetHeight);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [pc, asking]);

  useEffect(() => {
    if (asking) return; // Esc answers the question first
    const onKey = (e) => e.key === "Escape" && pc.miniClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pc, asking]);

  return (
    <div className="mini" ref={box}>
      <header>
        <span className="avatar"><AudioLines size={14} /></span>
        <b>Jarvis</b>
        <small role="status">{statusOf(state)}</small>
        {state.speaking && <button className="btn ghost small icon" onClick={() => pc.miniQuiet()} aria-label="Stop talking"><Square size={12} /></button>}
        <button className="btn ghost small icon" onClick={() => pc.miniOpenApp()} aria-label="Open the full app"><Maximize2 size={13} /></button>
        <button className="btn ghost small icon" onClick={() => pc.miniClose()} aria-label="Close"><X size={15} /></button>
      </header>
      {state.question && (
        <div className="mini-talk">
          <small>{state.question}</small>
          {state.reply && !state.busy && <p>{state.reply}</p>}
        </div>
      )}
      <Composer
        inputRef={input}
        busy={state.busy}
        listening={state.listen === "listening" || state.listen === "starting"}
        onSend={(text) => pc.miniSend(text)}
        onMic={() => pc.miniListen()}
      />
      <ConfirmDialog pc={pc} onAsking={setAsking} />
    </div>
  );
}

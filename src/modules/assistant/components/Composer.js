"use client";

import { useState } from "react";
import { ArrowUp, Mic, MicOff } from "lucide-react";

// The text box with the microphone and the send button.
export default function Composer({ inputRef, busy, listening, onSend, onMic }) {
  const [input, setInput] = useState("");

  function submit(e) {
    e.preventDefault();
    if (busy || !input.trim()) return;
    onSend(input);
    setInput("");
  }

  return (
    <form className="composer" onSubmit={submit}>
      <textarea
        ref={inputRef}
        rows={1}
        maxLength={1000}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        // Enter sends, Shift + Enter starts a new line
        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && submit(e)}
        placeholder="Ask Jarvis to do something…"
        aria-label="Command"
      />
      <button type="button" className={"btn icon ghost" + (listening ? " live" : "")} onClick={onMic} aria-label={listening ? "Stop listening" : "Start listening"}>
        {listening ? <Mic size={16} /> : <MicOff size={16} />}
      </button>
      <button type="submit" className="btn icon primary" disabled={busy || !input.trim()} aria-label="Send">
        <ArrowUp size={16} />
      </button>
    </form>
  );
}

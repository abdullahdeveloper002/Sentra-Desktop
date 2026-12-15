"use client";

// The "are you sure?" box, for Jarvis tasks and for risky actions. The app asks, this shows the
// question, and only the "Yes" button answers yes: Cancel is focused first and
// Esc cancels.

import { useEffect, useRef, useState } from "react";
import { ShieldQuestion, TriangleAlert } from "lucide-react";

function ConfirmBox({ request, onAnswer }) {
  const dialog = useRef(null);
  const everyday = request.tone === "ask"; // a normal task, not a risky one
  const Icon = everyday ? ShieldQuestion : TriangleAlert;

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={everyday ? "confirm ask" : "confirm"}
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        onAnswer(false);
      }}
    >
      <span className="confirm-icon"><Icon size={20} /></span>
      <h2 id="confirm-title">{request.message}</h2>
      <p>{request.detail}</p>
      <div>
        <button className="btn" autoFocus onClick={() => onAnswer(false)}>Cancel</button>
        <button className={everyday ? "btn primary" : "btn solid-danger"} onClick={() => onAnswer(true)}>Yes, do it</button>
      </div>
    </dialog>
  );
}

export default function ConfirmDialog({ pc, onAsking }) {
  const [queue, setQueue] = useState([]);

  useEffect(
    () =>
      pc.onEvent((event) => {
        if (event.type === "confirm") setQueue((q) => [...q, event]);
        if (event.type === "confirm-expired") setQueue((q) => q.filter((r) => r.id !== event.id));
      }),
    [pc]
  );

  const request = queue[0];
  const asking = Boolean(request);
  useEffect(() => {
    onAsking?.(asking);
  }, [asking, onAsking]);

  if (!request) return null;

  return (
    <ConfirmBox
      key={request.id}
      request={request}
      onAnswer={(yes) => {
        pc.answerConfirm(request.id, yes);
        setQueue((q) => q.slice(1));
      }}
    />
  );
}

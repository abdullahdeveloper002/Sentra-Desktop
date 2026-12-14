"use client";

// The "are you sure?" box for risky actions. The app asks, this shows the
// question, and only the "Yes" button answers yes: Cancel is focused first and
// Esc cancels.

import { useEffect, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";

function ConfirmBox({ request, onAnswer }) {
  const dialog = useRef(null);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="confirm"
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        onAnswer(false);
      }}
    >
      <span className="confirm-icon"><TriangleAlert size={20} /></span>
      <h2 id="confirm-title">{request.message}</h2>
      <p>{request.detail}</p>
      <div>
        <button className="btn" autoFocus onClick={() => onAnswer(false)}>Cancel</button>
        <button className="btn solid-danger" onClick={() => onAnswer(true)}>Yes, do it</button>
      </div>
    </dialog>
  );
}

export default function ConfirmDialog({ pc }) {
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

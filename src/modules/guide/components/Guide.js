"use client";

// Three short screens for someone who opens the app for the first time.

import { useEffect, useRef, useState } from "react";
import { AppWindow, AudioLines, Bell, BellRing, Camera, Mic, ShieldQuestion, Timer, Volume2 } from "lucide-react";
import Modal from "@/shared/components/Modal";
import "@/modules/guide/guide.css";

const STEPS = [
  {
    title: "Meet Jarvis",
    text: "Your assistant for this laptop. You can talk or type.",
    rows: [
      [Mic, "Press the big circle", "Or press Ctrl + Alt + J from any program."],
      [AudioLines, "Say “Jarvis” first", "Then say what you want, in one sentence."],
    ],
  },
  {
    title: "What you can say",
    text: "Start each one with “Jarvis”. These are good first ones to try.",
    rows: [
      [AppWindow, "“Open Notepad”", "Works for apps, folders and websites."],
      [Timer, "“Set a timer for 5 minutes”", "It tells you when the time is up."],
      [BellRing, "“Remind me to drink water in 20 minutes”", "Use your own words for the reminder."],
      [Volume2, "“Set the volume to 40”", "Also brightness, music and Wi-Fi."],
      [Camera, "“Take a screenshot”", "It is saved in your Pictures folder."],
    ],
  },
  {
    title: "Good to know",
    text: "You always decide what happens.",
    rows: [
      [ShieldQuestion, "Jarvis asks first", "Press Yes or Cancel. With Ollama installed, it learns from your answers."],
      [AudioLines, "Small Jarvis: Ctrl + Alt + K", "A little box on top of any program. Press it again to close."],
      [Bell, "The bell keeps your alerts", "Timers, reminders and warnings. Click one to open its page."],
    ],
  },
];

export default function Guide({ onClose }) {
  const [at, setAt] = useState(0);
  const step = STEPS[at];
  const last = at === STEPS.length - 1;
  const next = useRef(null);

  // Enter goes on to the next screen, instead of pressing the X.
  useEffect(() => next.current.focus(), []);

  return (
    <Modal
      title={step.title}
      description={step.text}
      onClose={onClose}
      onSubmit={() => (last ? onClose() : setAt(at + 1))}
      footer={
        <>
          <span className="guide-count">{at + 1} of {STEPS.length}</span>
          {at > 0 ? (
            <button type="button" className="btn" onClick={() => setAt(at - 1)}>Back</button>
          ) : (
            <button type="button" className="btn ghost" onClick={onClose}>Skip</button>
          )}
          <button ref={next} type="submit" className="btn primary">{last ? "Start" : "Next"}</button>
        </>
      }
    >
      <ul className="guide">
        {step.rows.map(([Icon, title, text]) => (
          <li key={title}>
            <span className="tile"><Icon size={16} /></span>
            <div>
              <b>{title}</b>
              <small>{text}</small>
            </div>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

"use client";

// Theme (light or dark) and accent colour: remembered, applied to the page, and shared
// by everything that shows them (the top bar button and Settings).

import { useEffect, useState } from "react";
import { DEFAULT_ACCENT, isAccent } from "@/shared/accents";

const THEMES = ["light", "dark"];
const EVENT = "sentra-appearance";

// Nothing chosen yet (or an old "same as Windows" choice): start with what Windows uses now.
function windowsTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readAppearance() {
  const theme = localStorage.getItem("theme");
  const accent = localStorage.getItem("accent");
  return {
    theme: THEMES.includes(theme) ? theme : windowsTheme(),
    accent: isAccent(accent) ? accent : DEFAULT_ACCENT,
  };
}

// Puts the choice on the page. (The same few lines also run in layout.js before the first paint.)
function applyAppearance({ theme, accent }) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  if (accent === DEFAULT_ACCENT) delete root.dataset.accent;
  else root.dataset.accent = accent;
}

function setAppearance(change) {
  const next = { ...readAppearance(), ...change };
  localStorage.setItem("theme", next.theme);
  localStorage.setItem("accent", next.accent);
  applyAppearance(next);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
}

export function useAppearance() {
  const [state, setState] = useState(readAppearance);
  useEffect(() => {
    const onChange = (e) => setState(e.detail);
    // "storage" is sent to our other window (the small Jarvis) when the choice changes
    const onOther = () => {
      applyAppearance(readAppearance());
      setState(readAppearance());
    };
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onOther);
    applyAppearance(readAppearance());
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener("storage", onOther);
    };
  }, []);
  return { ...state, setTheme: (theme) => setAppearance({ theme }), setAccent: (accent) => isAccent(accent) && setAppearance({ accent }) };
}

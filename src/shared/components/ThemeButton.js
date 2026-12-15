"use client";

import { useEffect } from "react";
import { Sun, Moon } from "lucide-react";
import { useAppearance } from "@/shared/appearance";

// The window's minimize / maximize / close buttons take the colours of our bar.
function paintTitleBar() {
  const bar = document.querySelector(".topbar");
  if (!bar) return;
  const style = getComputedStyle(bar);
  window.pc?.setTitleBar({ color: style.backgroundColor, symbolColor: style.color });
}

// One click switches between light and dark. The choice is remembered.
export default function ThemeButton() {
  const { theme, setTheme } = useAppearance();

  useEffect(() => {
    paintTitleBar();

    const windows = window.matchMedia("(prefers-color-scheme: dark)");
    windows.addEventListener("change", paintTitleBar);
    return () => windows.removeEventListener("change", paintTitleBar);
  }, [theme]);

  const next = theme === "dark" ? "light" : "dark";
  const Icon = theme === "dark" ? Moon : Sun;
  return (
    <button type="button" className="btn icon" aria-label={`Switch to ${next} theme`} data-tip={`Switch to ${next} theme`} onClick={() => setTheme(next)}>
      <Icon size={16} />
    </button>
  );
}

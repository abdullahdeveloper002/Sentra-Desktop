"use client";

import { useEffect, useState } from "react";
import { Monitor, Sun, Moon } from "lucide-react";
import Dropdown from "@/shared/components/Dropdown";

const THEMES = [
  { value: "system", label: "Same as Windows", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

// The window's minimize / maximize / close buttons take the colours of our bar.
function paintTitleBar() {
  const bar = document.querySelector(".topbar");
  if (!bar) return;
  const style = getComputedStyle(bar);
  window.pc?.setTitleBar({ color: style.backgroundColor, symbolColor: style.color });
}

// Theme menu. The choice is remembered.
export default function ThemeButton() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem("theme");
    return THEMES.some((t) => t.value === saved) ? saved : "system";
  });

  useEffect(() => {
    if (theme === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
    paintTitleBar();

    const windows = window.matchMedia("(prefers-color-scheme: dark)");
    windows.addEventListener("change", paintTitleBar);
    return () => windows.removeEventListener("change", paintTitleBar);
  }, [theme]);

  const { Icon, label } = THEMES.find((t) => t.value === theme);
  return <Dropdown value={theme} options={THEMES} onChange={setTheme} label={`Theme: ${label}`} tip="Theme" trigger={<Icon size={16} />} />;
}

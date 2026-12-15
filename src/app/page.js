"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, CircleCheck, TriangleAlert } from "lucide-react";
import assistant from "@/modules/assistant";
import dashboard from "@/modules/dashboard";
import controls from "@/modules/controls";
import apps from "@/modules/apps";
import programs from "@/modules/programs";
import routines from "@/modules/routines";
import files from "@/modules/files";
import notes from "@/modules/notes";
import timers from "@/modules/timers";
import screenshots from "@/modules/screenshot";
import cleanup from "@/modules/cleanup";
import settings from "@/modules/settings";
import { JarvisProvider } from "@/modules/assistant/components/JarvisProvider";
import AutoListen from "@/modules/assistant/components/AutoListen";
import MicStatus from "@/modules/assistant/components/MicStatus";
import NotificationBell from "@/modules/notifications/components/NotificationBell";
import Guide from "@/modules/guide/components/Guide";
import CommandPalette from "@/modules/palette/components/CommandPalette";
import { StatsProvider } from "@/modules/dashboard/components/StatsProvider";
import SideHealth from "@/modules/dashboard/components/SideHealth";
import Sidebar from "@/shared/components/Sidebar";
import ThemeButton from "@/shared/components/ThemeButton";
import Tooltip from "@/shared/components/Tooltip";
import ConfirmDialog from "@/shared/components/ConfirmDialog";

// To add a feature: create a folder in src/modules and add it to this list.
const PAGES = [
  assistant, routines,
  apps, files, notes, timers, screenshots,
  dashboard, controls, programs, cleanup,
  settings,
];

export default function Home() {
  const [pc, setPc] = useState(null); // null = checking, false = opened in a normal browser
  const [page, setPage] = useState(PAGES[0].id);
  const [intent, setIntent] = useState(null); // why a page was opened, e.g. a file to find
  const [toast, setToast] = useState(null);
  const [searching, setSearching] = useState(false);
  const [guide, setGuide] = useState(false); // the three first-time screens
  const [collapsed, setCollapsed] = useState(false); // the person's choice
  const [narrow, setNarrow] = useState(false); // small window: always collapsed

  useEffect(() => {
    // the assistant screen comes first, so the menu starts as a slim icon rail (once)
    if (!localStorage.getItem("railByDefault")) {
      localStorage.setItem("railByDefault", "1");
      localStorage.setItem("sidebar", "collapsed");
    }
    setCollapsed(localStorage.getItem("sidebar") === "collapsed");
    const small = window.matchMedia("(max-width: 56rem)");
    const check = () => setNarrow(small.matches);
    check();
    small.addEventListener("change", check);
    return () => small.removeEventListener("change", check);
  }, []);

  const toggleSidebar = useCallback(() => {
    setCollapsed((was) => {
      localStorage.setItem("sidebar", was ? "open" : "collapsed");
      return !was;
    });
  }, []);

  useEffect(() => {
    setPc(window.pc ?? false);
    setGuide(!localStorage.getItem("guide.done"));
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (!e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "k") {
        e.preventDefault();
        setSearching((open) => !open);
      } else if (key === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleSidebar]);

  // `action` is an optional { label, run } button, such as Undo
  const notify = useCallback((text, isError = false, action) => {
    setToast({ text, isError, action, id: Date.now() });
  }, []);

  // the app can send us to a page (Jarvis: "find my CV")
  useEffect(
    () =>
      window.pc?.onEvent((event) => {
        if (event.type !== "navigate") return;
        setPage(event.page);
        setIntent({ query: event.query });
      }),
    []
  );

  const goTo = useCallback((id) => {
    setIntent(null);
    setPage(id);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), toast.action ? 6000 : 2600);
    return () => clearTimeout(id);
  }, [toast]);

  if (pc === null) return null;

  if (pc === false) {
    return (
      <div className="center">
        <div>
          <h1>Open this in the desktop app</h1>
          <p className="muted">
            Sentra Desktop needs its Electron window to reach your laptop. Start it with{" "}
            <b className="mono">npm run dev</b> or <b className="mono">npm start</b>.
          </p>
        </div>
      </div>
    );
  }

  const current = PAGES.find((p) => p.id === page);
  const small = collapsed || narrow;

  return (
    <JarvisProvider pc={pc}>
      <AutoListen pc={pc} />
      <StatsProvider pc={pc}>
        <div className={"shell" + (small ? " collapsed" : "")}>
          <Sidebar pages={PAGES} current={page} onSelect={goTo} collapsed={small} footer={<SideHealth />} />
          <div className="main">
            <header className="topbar">
              <div className="topbar-title">
                <h1>{current.label}</h1>
              </div>
              <div className="topbar-actions">
                <NotificationBell pc={pc} onNavigate={goTo} />
                <ThemeButton />
                <MicStatus />
              </div>
            </header>
            <main className="content">
              <current.View pc={pc} notify={notify} onNavigate={goTo} onGuide={() => setGuide(true)} intent={intent} />
            </main>
          </div>
          {!narrow && (
            <button
              className="edge-toggle"
              onClick={toggleSidebar}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              data-tip={collapsed ? "Expand sidebar (Ctrl + B)" : "Collapse sidebar (Ctrl + B)"}
              data-tip-side="right"
            >
              {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            </button>
          )}
          {searching && (
            <CommandPalette pc={pc} pages={PAGES} notify={notify} onNavigate={goTo} onClose={() => setSearching(false)} />
          )}
          {guide && (
            <Guide
              onClose={() => {
                localStorage.setItem("guide.done", "1");
                setGuide(false);
              }}
            />
          )}
          <ConfirmDialog pc={pc} />
          <Tooltip />
          {toast && (
            <div key={toast.id} role="status" className={"toast" + (toast.isError ? " error" : "")}>
              {toast.isError ? <TriangleAlert size={16} /> : <CircleCheck size={16} />}
              {toast.text}
              {toast.action && (
                <button
                  onClick={() => {
                    toast.action.run();
                    setToast(null);
                  }}
                >
                  {toast.action.label}
                </button>
              )}
            </div>
          )}
        </div>
      </StatsProvider>
    </JarvisProvider>
  );
}

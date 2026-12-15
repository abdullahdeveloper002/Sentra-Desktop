"use client";

import { useEffect, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import "@/modules/settings/settings.css";
import Switch from "@/shared/components/Switch";
import Dropdown from "@/shared/components/Dropdown";
import WindowsSettings from "@/modules/system/components/WindowsSettings";
import { ACCENTS } from "@/shared/accents";
import { useAppearance } from "@/shared/appearance";

const TABS = [["windows", "Windows"], ["app", "This app"]];
const percents = (list) => list.map((v) => ({ value: v, label: `${v}%` }));

function Row({ title, text, children }) {
  return (
    <div className="pref">
      <div>
        <b>{title}</b>
        <small>{text}</small>
      </div>
      {children}
    </div>
  );
}

const THEME_CHOICES = [["light", "Light"], ["dark", "Dark"]];

// light or dark, and the accent colour: they change at once and are remembered
function Appearance() {
  const { theme, accent, setTheme, setAccent } = useAppearance();
  return (
    <>
      <h2 className="group-title">Appearance</h2>
      <section className="card rows">
        <Row title="Theme" text="Light or dark.">
          <div className="segmented" role="group" aria-label="Theme">
            {THEME_CHOICES.map(([value, label]) => (
              <button key={value} className={theme === value ? "active" : ""} aria-pressed={theme === value} onClick={() => setTheme(value)}>{label}</button>
            ))}
          </div>
        </Row>
        <Row title="Accent colour" text="Buttons, switches, highlights, charts and the logo.">
          <div className="swatches" role="radiogroup" aria-label="Accent colour">
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                role="radio"
                aria-checked={accent === a.id}
                aria-label={a.name}
                data-tip={a.name}
                className={"swatch" + (accent === a.id ? " on" : "")}
                style={{ "--swatch": `light-dark(${a.light}, ${a.dark})` }}
                onClick={() => setAccent(a.id)}
              >
                {accent === a.id && <Check size={14} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </Row>
      </section>
    </>
  );
}

const DOES = {
  launch: "Open", chrome: "Chrome profile", folder: "Open folder", website: "Open website", search: "Search",
  volume: "Volume", brightness: "Brightness", media: "Music", screenshot: "Screenshot", desktop: "Show desktop",
  timer: "Timer", note: "Note", find: "Find file", dark: "Dark mode", routine: "Routine", shortcut: "Shortcut",
};
const doing = (actions) => actions.map((a) => `${DOES[a.type] ?? a.type}${a.value ? `: ${a.value.replace(/^add:/, "")}` : ""}`).join(" + ");

// the sentences Jarvis learned from your Yes and Cancel answers
function Learned({ pc, notify }) {
  const [items, setItems] = useState(null);
  // an app that was started before this feature existed has no listLearned yet: show nothing
  const refresh = () => (typeof pc.listLearned === "function" ? pc.listLearned().then(setItems).catch(() => setItems(false)) : setItems(false));
  useEffect(() => {
    refresh();
  }, [pc]);

  if (items === null || items === false) return null; // an older copy of the app has nothing to show yet

  async function forget(entry) {
    const r = await pc.removeLearned(entry.id);
    if (!r.ok) return refresh();
    setItems((list) => list.filter((e) => e.id !== entry.id));
    notify("Forgotten", false, { label: "Undo", run: async () => { await pc.restoreLearned(r.entry); refresh(); } });
  }

  async function forgetAll() {
    const r = await pc.clearLearned();
    setItems([]);
    notify("Jarvis forgot everything it learned", false, {
      label: "Undo",
      run: async () => {
        for (const entry of r.entries) await pc.restoreLearned(entry);
        refresh();
      },
    });
  }

  return (
    <>
      <h2 className="group-title">What Jarvis learned</h2>
      <section className="card rows">
        {items.length === 0 ? (
          <p className="pref muted small">Nothing yet. When you say Yes to something Jarvis chose, it is remembered here. Everything stays on this laptop.</p>
        ) : (
          <>
            {items.map((e) => (
              <div className="pref" key={e.id}>
                <div>
                  <b>“{e.said}”</b>
                  <small>{e.no ? "You said No to: " : ""}{doing(e.actions)}{!e.no && e.count > 1 ? ` · ${e.count} times` : ""}</small>
                </div>
                <button className="btn ghost danger small icon" aria-label="Forget this" data-tip="Forget this" onClick={() => forget(e)}><Trash2 size={13} /></button>
              </div>
            ))}
            <div className="pref">
              <small>{items.length} thing{items.length === 1 ? "" : "s"} learned</small>
              <button className="btn small" onClick={forgetAll}>Forget everything</button>
            </div>
          </>
        )}
      </section>
    </>
  );
}

// when this app asks first, how it starts and when it speaks up
function AppSettings({ pc, notify, onGuide }) {
  const [settings, setSettings] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    pc.getSettings().then(setSettings).catch(() => setFailed(true));
  }, [pc]);

  async function change(patch) {
    try {
      const r = await pc.setSettings(patch);
      if (r.ok) setSettings(r.settings);
      else notify(r.error, true);
    } catch {
      notify("Close the app completely and open it again to finish updating.", true);
    }
  }

  if (failed) return <p className="muted small">Close the app completely and open it again to finish updating.</p>;
  if (!settings) return null;
  const warn = settings.warnings;

  return (
    <>
      <h2 className="group-title">Permission</h2>
      <section className="card rows">
        <Row title="Ask me before every task" text="Jarvis waits for your Yes. Risky actions ask even when this is off.">
          <Switch on={settings.askFirst} label="Ask before every task" onChange={(v) => change({ askFirst: v })} />
        </Row>
      </section>

      <h2 className="group-title">Understanding</h2>
      <section className="card rows">
        <Row title="Understand with AI first" text="Your local AI (Ollama) reads what you say. The fixed rules help when it is off.">
          <Switch on={settings.aiFirst} label="Understand with AI first" onChange={(v) => change({ aiFirst: v })} />
        </Row>
        <Row title="Learn from my answers" text="Yes teaches Jarvis your words. No teaches it what you do not want.">
          <Switch on={settings.learn} label="Learn from my answers" onChange={(v) => change({ learn: v })} />
        </Row>
      </section>
      <Learned pc={pc} notify={notify} />

      <h2 className="group-title">Startup</h2>
      <section className="card rows">
        <Row title="Start with Windows" text="Opens quietly by the clock when you sign in.">
          <Switch on={settings.startWithWindows} label="Start with Windows" onChange={(v) => change({ startWithWindows: v })} />
        </Row>
        <Row title="Keep running when I close the window" text="Stays by the clock. Right-click the green icon to quit.">
          <Switch on={settings.keepRunning} label="Keep running when closed" onChange={(v) => change({ keepRunning: v })} />
        </Row>
        <Row title="Turn the microphone on at start" text="Jarvis listens for its name as soon as the app opens.">
          <Switch on={settings.listenOnStart} label="Microphone on at start" onChange={(v) => change({ listenOnStart: v })} />
        </Row>
      </section>

      <h2 className="group-title">Spoken warnings</h2>
      <section className="card rows">
        <Row title="Warn me out loud" text="Jarvis speaks and shows a Windows notification.">
          <Switch on={warn.on} label="Spoken warnings" onChange={(v) => change({ warnings: { on: v } })} />
        </Row>
        {warn.on && (
          <>
            <Row title="Battery is low" text="When it is not charging and drops to this level.">
              <div className="pick"><Dropdown label="Battery level" value={warn.battery} options={percents([10, 15, 20, 30])} onChange={(v) => change({ warnings: { battery: v } })} /></div>
            </Row>
            <Row title="Memory is almost full" text="When it stays above this level for a minute.">
              <div className="pick"><Dropdown label="Memory level" value={warn.memory} options={percents([85, 90, 95])} onChange={(v) => change({ warnings: { memory: v } })} /></div>
            </Row>
          </>
        )}
      </section>

      <h2 className="group-title">Help</h2>
      <section className="card rows">
        <Row title="First-time guide" text="Three short screens: how to talk to Jarvis and what to say.">
          <button className="btn small" onClick={onGuide}>Show again</button>
        </Row>
      </section>
    </>
  );
}

export default function Settings({ pc, notify, onNavigate, onGuide }) {
  const [tab, setTab] = useState(() => (localStorage.getItem("settings.tab") === "app" ? "app" : "windows"));
  // each tab loads once and then stays, so changing tabs never reads from Windows again
  const [seen, setSeen] = useState(() => new Set([tab]));
  const pick = (value) => {
    localStorage.setItem("settings.tab", value);
    setSeen((s) => new Set(s).add(value));
    setTab(value);
  };

  return (
    <div className="page settings">
      <div className="segmented tabs" role="group" aria-label="Settings">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            className={tab === value ? "active" : ""}
            aria-pressed={tab === value}
            onClick={() => pick(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {seen.has("windows") && (
        <div className="pane" hidden={tab !== "windows"}>
          <WindowsSettings pc={pc} notify={notify} onNavigate={onNavigate} />
        </div>
      )}
      {seen.has("app") && (
        <div className="pane" hidden={tab !== "app"}>
          <Appearance />
          <AppSettings pc={pc} notify={notify} onGuide={onGuide} />
        </div>
      )}
    </div>
  );
}

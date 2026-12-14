"use client";

import { useEffect, useState } from "react";
import "@/modules/settings/settings.css";
import Switch from "@/shared/components/Switch";
import Dropdown from "@/shared/components/Dropdown";
import WindowsSettings from "@/modules/system/components/WindowsSettings";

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

// when this app asks first, how it starts and when it speaks up
function AppSettings({ pc, notify }) {
  const [settings, setSettings] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    pc.getSettings().then(setSettings).catch(() => setFailed(true));
  }, [pc]);

  async function change(patch) {
    const r = await pc.setSettings(patch);
    if (r.ok) setSettings(r.settings);
    else notify(r.error, true);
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
    </>
  );
}

export default function Settings({ pc, notify, onNavigate }) {
  const [tab, setTab] = useState(() => (localStorage.getItem("settings.tab") === "app" ? "app" : "windows"));

  return (
    <div className="page settings">
      <div className="segmented tabs" role="group" aria-label="Settings">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            className={tab === value ? "active" : ""}
            aria-pressed={tab === value}
            onClick={() => {
              localStorage.setItem("settings.tab", value);
              setTab(value);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "windows" ? <WindowsSettings pc={pc} notify={notify} onNavigate={onNavigate} /> : <AppSettings pc={pc} notify={notify} />}
    </div>
  );
}

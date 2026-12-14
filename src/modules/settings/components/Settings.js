"use client";

import { useEffect, useState } from "react";
import "@/modules/settings/settings.css";
import Switch from "@/shared/components/Switch";
import Dropdown from "@/shared/components/Dropdown";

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

export default function Settings({ pc, notify }) {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    pc.getSettings().then(setSettings);
  }, [pc]);

  async function change(patch) {
    const r = await pc.setSettings(patch);
    if (r.ok) setSettings(r.settings);
    else notify(r.error, true);
  }

  if (!settings) return null;
  const warn = settings.warnings;

  return (
    <div className="page settings">
      <h2 className="group-title">Startup</h2>
      <section className="card">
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
      <section className="card">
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
    </div>
  );
}

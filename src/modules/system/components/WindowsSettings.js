"use client";

// Everyday Windows settings, managed from inside the app.

import { useCallback, useEffect, useState } from "react";
import {
  Wifi, Bluetooth, Moon, FileType, EyeOff, Zap, Search, ArrowUpRight, RotateCw, Volume2, ListChecks, Eraser,
  Monitor, SunMoon, Network, Cable, Printer, Mouse, Languages, CalendarClock, Palette, PanelBottom, Bell, AppWindow,
  FileCheck, HardDrive, BatteryMedium, KeyRound, ShieldCheck, Mic, Camera, RefreshCw, Shield, Info,
} from "lucide-react";
import "@/modules/system/system.css";
import LINKS from "@/modules/system/links.json";
import Switch from "@/shared/components/Switch";
import Dropdown from "@/shared/components/Dropdown";

const ICONS = {
  display: Monitor, nightlight: SunMoon, sound: Volume2, network: Network, bluetooth: Cable, printers: Printer,
  mouse: Mouse, language: Languages, datetime: CalendarClock, personalization: Palette, taskbar: PanelBottom,
  notifications: Bell, apps: AppWindow, defaultapps: FileCheck, storage: HardDrive, battery: BatteryMedium,
  accounts: KeyRound, privacy: ShieldCheck, microphone: Mic, camera: Camera, update: RefreshCw, security: Shield, about: Info,
};

const minutes = (m) => (m === 0 ? "Never" : m < 60 ? `${m} minute${m === 1 ? "" : "s"}` : `${m / 60} hour${m === 60 ? "" : "s"}`);
const CHOICES = [1, 2, 3, 5, 10, 15, 30, 45, 60, 120, 180, 300, 0];

// One part of the page: it loads on its own, so a slow part doesn't hold up the rest.
function useSection(load) {
  const [state, setState] = useState({ data: null, error: "" });
  const reload = useCallback(async (again = true) => {
    try {
      const r = await load();
      if (r.ok) return setState({ data: r, error: "" });
      // Windows can be busy for a moment: try once more, and keep what we already showed
      if (again) return window.setTimeout(() => reload(false), 1500);
      setState((s) => (s.data ? s : { data: null, error: r.error }));
    } catch (err) {
      const old = /No handler registered|not a function/.test(err.message);
      setState((s) => (s.data && !old ? s : { data: null, error: old ? "Close the app completely and open it again to finish updating." : "This could not be read." }));
    }
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  const patch = (change) => setState((s) => ({ ...s, data: { ...s.data, ...change } }));
  return { ...state, reload: () => reload(), patch };
}

function Section({ title, section, children }) {
  return (
    <>
      <h2 className="group-title">{title}</h2>
      <section className="card rows">
        {section.error ? (
          <div className="pref">
            <small>{section.error}</small>
            <button className="btn small" onClick={section.reload}><RotateCw size={13} /> Try again</button>
          </div>
        ) : section.data ? (
          children(section.data)
        ) : (
          <div className="pref"><small>Reading from Windows…</small></div>
        )}
      </section>
    </>
  );
}

function Row({ Icon, title, text, children }) {
  return (
    <div className="pref">
      {Icon && <span className="tile"><Icon size={16} /></span>}
      <div className="pref-text">
        <b>{title}</b>
        {text && <small>{text}</small>}
      </div>
      {children}
    </div>
  );
}

export default function WindowsSettings({ pc, notify, onNavigate }) {
  const connections = useSection(() => pc.getConnections());
  const look = useSection(() => pc.getLook());
  const power = useSection(() => pc.getPower());
  const startup = useSection(() => pc.getStartupApps());
  const [busy, setBusy] = useState("");
  const [query, setQuery] = useState("");

  // show the new position at once, and go back if Windows says no
  async function change(key, section, optimistic, action) {
    setBusy(key);
    section.patch(optimistic);
    const r = await action();
    setBusy("");
    if (!r.ok) {
      if (r.error !== "Cancelled") notify(r.error, true);
      section.reload();
    }
    return r.ok;
  }

  async function radio(kind, on) {
    if (await change(kind, connections, { [kind]: on }, () => pc.setRadio(kind, on))) {
      window.setTimeout(connections.reload, 4000); // Wi-Fi needs a moment to reconnect
    }
  }

  const timeout = (key, data) => (
    <div className="pick wide">
      <Dropdown
        label={key}
        value={data[key]}
        options={[...new Set([...CHOICES, data[key]])].map((m) => ({ value: m, label: minutes(m) }))}
        onChange={(value) => change(key, power, { [key]: value }, () => pc.setPowerTimeout(key, value))}
      />
    </div>
  );

  const wanted = query.trim().toLowerCase();
  const links = LINKS.filter((l) => `${l.label} ${l.hint}`.toLowerCase().includes(wanted));

  return (
    <>
      <div className="also">
        {[["controls", "Sound, brightness & power", Volume2], ["programs", "Running programs", ListChecks], ["cleanup", "Free up space", Eraser]].map(
          ([page, label, Icon]) => (
            <button key={page} className="btn" onClick={() => onNavigate(page)}><Icon size={14} /> {label}</button>
          )
        )}
      </div>

      <Section title="Connections" section={connections}>
        {(data) => (
          <>
            <Row
              Icon={Wifi}
              title="Wi-Fi"
              text={data.wifi === null ? "Not found on this laptop" : !data.wifi ? "Off" : data.network?.name ? `Connected to ${data.network.name}` : data.network?.online ? "On, online" : "On, not connected"}
            >
              <Switch on={Boolean(data.wifi)} disabled={data.wifi === null || busy === "wifi"} label="Wi-Fi" onChange={(on) => radio("wifi", on)} />
            </Row>
            <Row Icon={Bluetooth} title="Bluetooth" text={data.bluetooth === null ? "Not found on this laptop" : data.bluetooth ? "On" : "Off"}>
              <Switch on={Boolean(data.bluetooth)} disabled={data.bluetooth === null || busy === "bluetooth"} label="Bluetooth" onChange={(on) => radio("bluetooth", on)} />
            </Row>
          </>
        )}
      </Section>

      <Section title="Look & folders" section={look}>
        {(data) =>
          [
            ["dark", Moon, "Windows dark mode", "For Windows and your apps"],
            ["extensions", FileType, "Show file extensions", "See “.pdf”, “.jpg” after file names"],
            ["hidden", EyeOff, "Show hidden files", "Also shows files Windows normally hides"],
          ].map(([name, Icon, title, text]) => (
            <Row key={name} Icon={Icon} title={title} text={text}>
              <Switch on={data[name]} disabled={busy === name} label={title} onChange={(on) => change(name, look, { [name]: on }, () => pc.setLook(name, on))} />
            </Row>
          ))
        }
      </Section>

      <Section title="Power & sleep" section={power}>
        {(data) => (
          <>
            <Row Icon={Zap} title="Power plan" text={data.plans.length > 1 ? "Balance between speed and battery" : "This laptop has one plan"}>
              <div className="pick wide">
                <Dropdown
                  label="Power plan"
                  value={data.plans.find((p) => p.active)?.id}
                  options={data.plans.map((p) => ({ value: p.id, label: p.name }))}
                  onChange={(id) => change("plan", power, { plans: data.plans.map((p) => ({ ...p, active: p.id === id })) }, () => pc.setPowerPlan(id))}
                />
              </div>
            </Row>
            {[["Turn off the screen", "screen"], ["Put the laptop to sleep", "sleep"]].map(
              ([title, kind]) =>
                data[`${kind}Ac`] !== null && (
                  <div key={kind} className="pref times">
                    <div className="pref-text">
                      <b>{title}</b>
                      <small>After no activity</small>
                    </div>
                    <label><span>Plugged in</span>{timeout(`${kind}Ac`, data)}</label>
                    <label><span>On battery</span>{timeout(`${kind}Dc`, data)}</label>
                  </div>
                )
            )}
          </>
        )}
      </Section>

      <Section title="Apps that start with Windows" section={startup}>
        {(data) =>
          data.items.length === 0 ? (
            <div className="pref"><small>Nothing starts on its own.</small></div>
          ) : (
            data.items.map((item) => (
              <Row
                key={item.id}
                title={item.name}
                text={<span data-tip={item.command}>{item.file}{!item.editable && " · for all users, change it in Task Manager"}</span>}
              >
                {item.editable ? (
                  <Switch
                    on={item.enabled}
                    disabled={busy === item.id}
                    label={`Start ${item.name} with Windows`}
                    onChange={(on) =>
                      change(item.id, startup, { items: data.items.map((i) => (i.id === item.id ? { ...i, enabled: on } : i)) }, () => pc.setStartupApp(item.id, on))
                    }
                  />
                ) : (
                  <span className="badge">{item.enabled ? "On" : "Off"}</span>
                )}
              </Row>
            ))
          )
        }
      </Section>

      <div className="all-head">
        <div>
          <h2 className="group-title">Every other setting</h2>
          <p className="small muted">These open the matching page of Windows Settings.</p>
        </div>
        <label className="field">
          <Search size={15} />
          <input placeholder="Find a setting…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {links.length === 0 && <p className="muted small">No setting matches “{query}”.</p>}
      <div className="grid settings-links">
        {links.map((link) => {
          const Icon = ICONS[link.id];
          return (
            <button
              key={link.id}
              className="settings-link"
              onClick={async () => {
                const r = await pc.openSettings(link.id);
                if (!r.ok) notify(r.error, true);
              }}
            >
              <span className="tile"><Icon size={16} /></span>
              <span>
                <b>{link.label}</b>
                <small>{link.hint}</small>
              </span>
              <ArrowUpRight size={14} />
            </button>
          );
        })}
      </div>
    </>
  );
}

"use client";

import { useState } from "react";
import {
  Cpu, MemoryStick, HardDrive, Battery, BatteryCharging, TriangleAlert, CircleCheck,
  Lock, VolumeX, Activity, Camera, ArrowRight,
} from "lucide-react";
import "@/modules/dashboard/dashboard.css";
import ActivityChart from "@/modules/dashboard/components/ActivityChart";
import { useStats } from "@/modules/dashboard/components/StatsProvider";
import Meter from "@/shared/components/Meter";
import { usePolling } from "@/shared/hooks";
import { cpuName, level, programName, size, uptime, windowsName } from "@/shared/format";

const TONE_WORDS = { warn: "High", danger: "Critical" };

function StatCard({ Icon, label, value, unit, sub, percent, tone = "" }) {
  return (
    <div className="card stat">
      <div className="stat-top">
        <Icon size={15} />
        <span>{label}</span>
        {tone && (
          <span className={`badge ${tone}`}>
            <TriangleAlert size={11} /> {TONE_WORDS[tone]}
          </span>
        )}
      </div>
      <div className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      <Meter percent={percent} tone={tone} label={label} />
      <div className="stat-sub">{sub}</div>
    </div>
  );
}

// The most important thing to know right now, with a way to act on it.
function Health({ stats, top, onNavigate }) {
  if (!stats) return null;
  let message = null;
  if (stats.memPercent >= 85) {
    message = {
      tone: level(stats.memPercent),
      title: `Memory is ${stats.memPercent}% full`,
      text: top ? `${programName(top.name)} is using the most: ${size(top.mb)}.` : "Closing a program would help.",
    };
  } else if (stats.disk?.percent >= 90) {
    message = { tone: level(stats.disk.percent), title: "The disk is nearly full", text: "Delete files you no longer need." };
  }

  if (!message) {
    return (
      <div className="health good">
        <CircleCheck size={17} />
        <p><b>Everything looks healthy.</b> No action needed.</p>
      </div>
    );
  }
  return (
    <div className={`health ${message.tone || "warn"}`}>
      <TriangleAlert size={17} />
      <p><b>{message.title}.</b> {message.text}</p>
      <button className="btn small" onClick={() => onNavigate("programs")}>
        Review programs <ArrowRight size={13} />
      </button>
    </div>
  );
}

export default function Dashboard({ pc, notify, onNavigate }) {
  const { stats, history, battery } = useStats();
  const [programs, setPrograms] = useState(null);

  usePolling(async () => setPrograms(await pc.listProcesses()), 10000);

  async function quick(fn, doneText) {
    const r = await fn();
    if (r.ok === false || r.error) {
      if (r.error !== "Cancelled") notify(r.error ?? "That didn't work", true);
    } else notify(doneText);
  }

  async function screenshot() {
    const r = await pc.command("take a screenshot", []);
    const done = r.results?.[0];
    notify(done?.ok ? "Screenshot saved in Pictures" : done?.error ?? "Could not take a screenshot", !done?.ok);
  }

  const topFive = programs?.slice(0, 5) ?? [];
  const biggest = topFive[0]?.mb || 1;
  const disk = stats?.disk;
  const lowBattery = battery && !battery.charging && battery.level <= 20;

  return (
    <div className="page">
      <Health stats={stats} top={topFive[0]} onNavigate={onNavigate} />

      <div className="grid stats">
        <StatCard
          Icon={Cpu}
          label="Processor"
          value={stats?.cpu ?? "–"}
          unit="%"
          percent={stats?.cpu ?? 0}
          tone={level(stats?.cpu ?? 0)}
          sub={stats ? `${stats.threads} threads` : "Reading…"}
        />
        <StatCard
          Icon={MemoryStick}
          label="Memory"
          value={stats ? stats.memUsedGb.toFixed(1) : "–"}
          unit="GB"
          percent={stats?.memPercent ?? 0}
          tone={level(stats?.memPercent ?? 0)}
          sub={stats ? `${stats.memPercent}% of ${stats.memTotalGb.toFixed(1)} GB` : "Reading…"}
        />
        <StatCard
          Icon={HardDrive}
          label="Storage"
          value={disk ? Math.round(disk.totalGb - disk.usedGb) : "–"}
          unit="GB free"
          percent={disk?.percent ?? 0}
          tone={level(disk?.percent ?? 0)}
          sub={disk ? `${disk.percent}% of ${Math.round(disk.totalGb)} GB used` : "Reading…"}
        />
        <StatCard
          Icon={battery?.charging ? BatteryCharging : Battery}
          label="Battery"
          value={battery ? battery.level : "–"}
          unit="%"
          percent={battery?.level ?? 0}
          tone={lowBattery ? "danger" : ""}
          sub={battery ? (battery.charging ? "Plugged in" : "On battery") : "No battery found"}
        />
      </div>

      <div className="grid overview">
        <section className="card">
          <div className="card-head">
            <h2>Activity</h2>
          </div>
          <ActivityChart history={history} />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Top programs</h2>
            <button className="btn ghost small" onClick={() => onNavigate("programs")}>View all</button>
          </div>
          {programs === null && <p className="muted small">Loading…</p>}
          <ul className="top-list">
            {topFive.map((p) => (
              <li key={p.name}>
                <div>
                  <span>{programName(p.name)}</span>
                  <span className="mono muted">{size(p.mb)}</span>
                </div>
                <Meter percent={(p.mb / biggest) * 100} label={programName(p.name)} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card quick">
        <div className="btn-row">
          <button className="btn" onClick={() => quick(() => pc.power("lock"), "Locked")}><Lock size={15} /> Lock</button>
          <button className="btn" onClick={() => quick(() => pc.volume("togglemute"), "Sound changed")}><VolumeX size={15} /> Mute</button>
          <button className="btn" onClick={screenshot}><Camera size={15} /> Screenshot</button>
          <button className="btn" onClick={() => quick(() => pc.launch("taskmanager"), "Task Manager opened")}><Activity size={15} /> Task Manager</button>
        </div>
        <dl className="device">
          <div><dt>Device</dt><dd>{stats?.host ?? "–"}</dd></div>
          <div><dt>System</dt><dd>{stats ? windowsName(stats.platform) : "–"}</dd></div>
          <div><dt>Running for</dt><dd>{stats ? uptime(stats.uptimeHours) : "–"}</dd></div>
          <div data-tip={stats?.cpuName}><dt>Processor</dt><dd>{stats ? cpuName(stats.cpuName) : "–"}</dd></div>
        </dl>
      </section>
    </div>
  );
}

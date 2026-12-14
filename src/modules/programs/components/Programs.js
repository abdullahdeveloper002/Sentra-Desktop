"use client";

import { useState } from "react";
import { Search, RefreshCw, ShieldCheck, ArrowDown } from "lucide-react";
import { useStats } from "@/modules/dashboard/components/StatsProvider";
import { usePolling } from "@/shared/hooks";
import Meter from "@/shared/components/Meter";
import Dropdown from "@/shared/components/Dropdown";
import ViewSwitch from "@/shared/components/ViewSwitch";
import { programName, size } from "@/shared/format";
import "@/modules/programs/programs.css";

export default function Programs({ pc, notify }) {
  const { stats } = useStats();
  const [rows, setRows] = useState(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("mb"); // "mb" | "name"
  const [view, setView] = useState(() => (localStorage.getItem("programs.view") === "cards" ? "cards" : "list"));

  function changeView(next) {
    localStorage.setItem("programs.view", next);
    setView(next);
  }

  async function load() {
    setRows(await pc.listProcesses());
  }
  usePolling(load, 5000);

  async function close(row) {
    const r = await pc.killProcess(row.name);
    if (r.ok) notify(`${programName(row.name)} closed`);
    else if (r.error !== "Cancelled") notify(r.error, true);
    load();
  }

  const wanted = query.trim().toLowerCase();
  const shown = (rows ?? [])
    .filter((r) => `${r.name} ${programName(r.name)}`.toLowerCase().includes(wanted))
    .sort((a, b) => (sort === "name" ? programName(a.name).localeCompare(programName(b.name)) : b.mb - a.mb));
  const biggest = Math.max(1, ...(rows ?? []).map((r) => r.mb));

  const header = (key, text, className) => (
    <th className={className} aria-sort={sort === key ? (key === "name" ? "ascending" : "descending") : "none"}>
      <button onClick={() => setSort(key)} className={sort === key ? "active" : ""}>
        {text}
        {sort === key && <ArrowDown size={11} />}
      </button>
    </th>
  );

  const identity = (r) => (
    <div className="program">
      <span className="program-letter">{programName(r.name)[0].toUpperCase()}</span>
      <span className="program-names">
        <b>{programName(r.name)}</b>
        {r.name !== programName(r.name) && <small>{r.name}</small>}
      </span>
    </div>
  );

  const action = (r) =>
    r.protected ? (
      <span className="badge" data-tip="Windows needs this program"><ShieldCheck size={11} /> System</span>
    ) : (
      <button className="btn small ghost danger" onClick={() => close(r)}>Close</button>
    );

  return (
    <div className="page">
      <div className="toolbar">
        <label className="field program-search">
          <Search size={15} />
          <input placeholder="Search programs…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="toolbar-end">
          <span className="small muted">
            {wanted ? `${shown.length} of ${rows?.length ?? 0} shown` : `Top ${shown.length} by memory`}
            {stats && ` · memory ${stats.memPercent}% full`}
          </span>
          <button className="btn small" onClick={load}><RefreshCw size={13} /> Refresh</button>
          {view === "cards" && (
            <div className="sort-pick">
              <Dropdown
                label="Sort by"
                value={sort}
                onChange={setSort}
                options={[{ value: "mb", label: "Most memory" }, { value: "name", label: "Name" }]}
              />
            </div>
          )}
          <ViewSwitch view={view} onChange={changeView} />
        </div>
      </div>

      {rows === null ? (
        <p className="card muted">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="card muted">No program matches “{query}”.</p>
      ) : view === "cards" ? (
        <div className="grid program-cards">
          {shown.map((r) => (
            <article key={r.name} className="card program-card">
              {identity(r)}
              <div className="program-size">
                <span>{size(r.mb)}</span>
                <small>{r.count} {r.count === 1 ? "process" : "processes"}</small>
              </div>
              <Meter percent={(r.mb / biggest) * 100} label={`${programName(r.name)} memory`} />
              <div className="program-action">{action(r)}</div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                {header("name", "Program")}
                <th className="num">Processes</th>
                {header("mb", "Memory", "memory")}
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.name}>
                  <td>{identity(r)}</td>
                  <td className="num">{r.count}</td>
                  <td className="memory">
                    <div>
                      <Meter percent={(r.mb / biggest) * 100} label={`${programName(r.name)} memory`} />
                      <span className="mono">{size(r.mb)}</span>
                    </div>
                  </td>
                  <td className="action">{action(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

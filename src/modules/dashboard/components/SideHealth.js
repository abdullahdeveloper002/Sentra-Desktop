"use client";

import "@/modules/dashboard/dashboard.css";
import Meter from "@/shared/components/Meter";
import { level } from "@/shared/format";
import { useStats } from "@/modules/dashboard/components/StatsProvider";

// Bottom of the sidebar: processor and memory at a glance, on every page.
export default function SideHealth() {
  const { stats } = useStats();
  const rows = [
    ["Processor", stats?.cpu],
    ["Memory", stats?.memPercent],
  ];
  return (
    <div className="side-health">
      {rows.map(([name, value]) => (
        <div key={name} data-tip={`${name} in use`} data-tip-side="right">
          <div className="side-health-row">
            <span>{name}</span>
            <span className="mono">{value === undefined ? "–" : `${value}%`}</span>
          </div>
          <Meter percent={value ?? 0} tone={level(value ?? 0)} label={name} />
        </div>
      ))}
    </div>
  );
}

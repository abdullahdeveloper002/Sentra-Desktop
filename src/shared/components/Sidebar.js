"use client";

import { MonitorCog } from "lucide-react";

// The menu on the left. Pages with the same `group` sit together. When
// `collapsed` it shows icons only, with the names as tooltips.
// `footer` is whatever should sit at the bottom.
export default function Sidebar({ pages, current, onSelect, footer, collapsed }) {
  const main = pages.filter((p) => p.group !== "bottom");
  const groups = [...new Set(main.map((p) => p.group))];

  const item = ({ id, label, Icon }) => (
    <button
      key={id}
      className={current === id ? "active" : ""}
      aria-current={current === id ? "page" : undefined}
      aria-label={label}
      data-tip={collapsed ? label : undefined}
      data-tip-side="right"
      onClick={() => onSelect(id)}
    >
      <Icon size={17} />
      <span>{label}</span>
    </button>
  );

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-logo"><MonitorCog size={18} /></div>
        <span className="brand-text">Sentra Desktop</span>
      </div>

      <nav className="nav main-nav">
        {groups.map((group) => (
          <div key={group} className="nav">
            <div className="nav-group">{group}</div>
            {main.filter((p) => p.group === group).map(item)}
          </div>
        ))}
      </nav>

      <div className="side-bottom">
        <nav className="nav">{pages.filter((p) => p.group === "bottom").map(item)}</nav>
        <div className="side-foot">{footer}</div>
      </div>
    </aside>
  );
}

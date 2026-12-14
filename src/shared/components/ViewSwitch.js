// The cards / list switch used at the top right of a page.

import { LayoutGrid, List } from "lucide-react";

const VIEWS = [
  { value: "cards", label: "Cards", Icon: LayoutGrid },
  { value: "list", label: "List", Icon: List },
];

export default function ViewSwitch({ view, onChange }) {
  return (
    <div className="segmented view-switch" role="group" aria-label="View">
      {VIEWS.map(({ value, label, Icon }) => (
        <button
          key={value}
          className={view === value ? "active" : ""}
          aria-pressed={view === value}
          aria-label={label}
          data-tip={label}
          onClick={() => onChange(value)}
        >
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}

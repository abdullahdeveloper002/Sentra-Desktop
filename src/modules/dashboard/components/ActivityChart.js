"use client";

// Processor and memory over the last two minutes, both on one 0–100% scale.
// Drawn in real pixels so lines, dots and text never stretch.

import { useEffect, useRef, useState } from "react";
import { HISTORY } from "@/modules/dashboard/components/StatsProvider";

const SERIES = [
  { key: "cpu", name: "Processor", color: "var(--brand)" },
  { key: "mem", name: "Memory", color: "var(--series-2)" },
];
const LEFT = 34;
const RIGHT = 8;
const TOP = 8;
const BOTTOM = 20;

export default function ActivityChart({ history }) {
  const box = useRef(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [hover, setHover] = useState(null); // index into history

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const plotW = Math.max(0, width - LEFT - RIGHT);
  const plotH = Math.max(0, height - TOP - BOTTOM);
  const offset = HISTORY - history.length; // newest sample is always at the right
  const x = (i) => LEFT + ((offset + i) / (HISTORY - 1)) * plotW;
  const y = (v) => TOP + plotH - (v / 100) * plotH;
  const latest = history.at(-1);
  const point = hover === null ? null : history[hover];

  function move(e) {
    const px = e.clientX - box.current.getBoundingClientRect().left;
    const i = Math.round(((px - LEFT) / plotW) * (HISTORY - 1)) - offset;
    setHover(history.length ? Math.max(0, Math.min(history.length - 1, i)) : null);
  }

  return (
    <>
      <div className="legend">
        {SERIES.map((s) => (
          <span key={s.key}>
            <i style={{ background: s.color }} />
            {s.name} <b className="mono">{latest ? `${latest[s.key]}%` : "–"}</b>
          </span>
        ))}
      </div>

      <div className="chart" ref={box} onPointerMove={move} onPointerLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label="Processor and memory use over the last two minutes">
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line className="chart-grid" x1={LEFT} x2={width - RIGHT} y1={y(v)} y2={y(v)} />
                {v % 50 === 0 && (
                  <text className="chart-tick" x={LEFT - 8} y={y(v) + 3.5} textAnchor="end">{v}%</text>
                )}
              </g>
            ))}
            <text className="chart-tick" x={LEFT} y={height - 4}>2 min ago</text>
            <text className="chart-tick" x={width - RIGHT} y={height - 4} textAnchor="end">now</text>

            {point && <line className="chart-cross" x1={x(hover)} x2={x(hover)} y1={TOP} y2={TOP + plotH} />}

            {SERIES.map((s) => (
              <g key={s.key}>
                {history.length > 1 && (
                  <polyline className="chart-line" stroke={s.color} points={history.map((p, i) => `${x(i)},${y(p[s.key])}`).join(" ")} />
                )}
                {latest && <circle className="chart-dot" fill={s.color} cx={x(hover ?? history.length - 1)} cy={y((point ?? latest)[s.key])} r="4" />}
              </g>
            ))}
          </svg>
        )}

        {point && (
          <div className="chart-tip" style={x(hover) > width / 2 ? { right: width - x(hover) + 10 } : { left: x(hover) + 10 }}>
            <span className="muted">{hover === history.length - 1 ? "Now" : `${(history.length - 1 - hover) * 2} s ago`}</span>
            {SERIES.map((s) => (
              <div key={s.key}>
                <i style={{ background: s.color }} />
                {s.name}
                <b className="mono">{point[s.key]}%</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

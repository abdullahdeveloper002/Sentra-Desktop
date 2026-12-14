"use client";

import { useCallback, useEffect, useState } from "react";
import { FileClock, Trash2, RotateCw, CircleCheck } from "lucide-react";
import "@/modules/cleanup/cleanup.css";
import Switch from "@/shared/components/Switch";
import { size } from "@/shared/format";

const PARTS = [
  { key: "temp", Icon: FileClock, title: "Temporary files", text: "Left behind by programs. Only files older than a day." },
  { key: "bin", Icon: Trash2, title: "Recycle Bin", text: "Files you deleted. After this they can’t be brought back." },
];

const readable = (bytes) => size(bytes / 1024 ** 2);
const count = (n) => `${n.toLocaleString("en-US")} file${n === 1 ? "" : "s"}`;

export default function Cleanup({ pc, notify }) {
  const [found, setFound] = useState(null); // null = measuring
  const [chosen, setChosen] = useState({ temp: true, bin: false });
  const [cleaning, setCleaning] = useState(false);
  const [done, setDone] = useState(null);

  const scan = useCallback(async () => {
    setFound(null);
    setFound(await pc.scanCleanup());
  }, [pc]);

  useEffect(() => {
    scan();
  }, [scan]);

  const total = found ? PARTS.reduce((sum, p) => sum + (chosen[p.key] ? found[p.key].bytes : 0), 0) : 0;
  const anything = found && PARTS.some((p) => chosen[p.key] && found[p.key].files > 0);

  async function clean() {
    setCleaning(true);
    setDone(null);
    const r = await pc.runCleanup(chosen);
    setCleaning(false);
    if (r.ok) {
      setDone(r);
      scan();
    } else if (r.error !== "Cancelled") notify(r.error, true);
  }

  return (
    <div className="page cleanup">
      <section className="card cleanup-total">
        <p>Space you can free</p>
        <div className="big">{found ? readable(total) : "Measuring…"}</div>
        <div className="btn-row">
          <button className="btn" disabled={!found || cleaning} onClick={scan}><RotateCw size={14} /> Scan again</button>
          <button className="btn primary" disabled={!anything || cleaning} onClick={clean}>{cleaning ? "Cleaning…" : "Clean now"}</button>
        </div>
      </section>

      {done && (
        <p className="result" role="status">
          <CircleCheck size={16} />
          Freed {readable(done.bytes)} from {count(done.files)}.
          {done.skipped > 0 && ` ${count(done.skipped)} in use, so left alone.`}
        </p>
      )}

      <section className="card cleanup-parts">
        {PARTS.map(({ key, Icon, title, text }) => (
          <div key={key} className="part">
            <span className="tile"><Icon size={16} /></span>
            <div>
              <b>{title}</b>
              <small>{text}</small>
            </div>
            <span className="part-size">
              <b>{found ? readable(found[key].bytes) : "…"}</b>
              <small>{found ? count(found[key].files) : ""}</small>
            </span>
            <Switch on={chosen[key]} label={`Clean ${title}`} onChange={(on) => setChosen((c) => ({ ...c, [key]: on }))} />
          </div>
        ))}
      </section>
    </div>
  );
}

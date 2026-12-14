"use client";

import { useState } from "react";
import { Images, Camera, FolderOpen, Trash2, ExternalLink } from "lucide-react";
import "@/modules/screenshot/screenshot.css";
import { useLive } from "@/shared/useLive";
import EmptyState from "@/shared/components/EmptyState";
import Modal from "@/shared/components/Modal";
import { size, when } from "@/shared/format";

export default function Gallery({ pc, notify }) {
  const [shots] = useLive(pc, "screenshots", pc.listShots);
  const [shown, setShown] = useState(null); // { name, time, url }
  const [taking, setTaking] = useState(false);

  const report = (r, text) => (r.ok ? text && notify(text) : notify(r.error, true));

  async function take() {
    setTaking(true);
    report(await pc.takeShot(), "Screenshot saved");
    setTaking(false);
  }

  async function view(shot) {
    const url = await pc.previewShot(shot.name);
    if (url) setShown({ ...shot, url });
    else notify("That picture is gone", true);
  }

  async function remove(name) {
    setShown(null);
    report(await pc.removeShot(name), "Moved to the Recycle Bin");
  }

  if (shots === null) return <p className="muted">Loading pictures…</p>;

  return (
    <div className="page">
      <div className="toolbar">
        <span className="small muted">
          {shots.total > shots.items.length ? `Newest ${shots.items.length} of ${shots.total}` : `${shots.total} screenshot${shots.total === 1 ? "" : "s"}`}
        </span>
        <div className="btn-row">
          <button className="btn" onClick={async () => report(await pc.openShotsFolder())}><FolderOpen size={14} /> Open folder</button>
          <button className="btn primary" disabled={taking} onClick={take}><Camera size={14} /> {taking ? "Taking…" : "Take screenshot"}</button>
        </div>
      </div>

      {shots.items.length === 0 && <EmptyState Icon={Images} title="No screenshots yet" text="Press “Take screenshot”, or say “Jarvis, take a screenshot”." />}

      <div className="grid shots">
        {shots.items.map((shot) => (
          <figure key={shot.name} className="shot">
            <button className="shot-picture" onClick={() => view(shot)} aria-label={`View screenshot from ${when(shot.time)}`}>
              <img src={shot.thumb} alt="" />
            </button>
            <figcaption>
              <div>
                <b>{when(shot.time)}</b>
                <small>{size(shot.bytes / 1024 ** 2)}</small>
              </div>
              <button className="btn ghost small icon" onClick={async () => report(await pc.revealShot(shot.name))} aria-label="Show in folder" data-tip="Show in folder"><FolderOpen size={13} /></button>
              <button className="btn ghost danger small icon" onClick={() => remove(shot.name)} aria-label="Delete" data-tip="Move to Recycle Bin"><Trash2 size={13} /></button>
            </figcaption>
          </figure>
        ))}
      </div>

      {shown && (
        <Modal
          wide
          title={when(shown.time)}
          onClose={() => setShown(null)}
          footer={
            <>
              <button type="button" className="btn ghost danger" onClick={() => remove(shown.name)}><Trash2 size={14} /> Delete</button>
              <button type="button" className="btn" onClick={async () => report(await pc.revealShot(shown.name))}><FolderOpen size={14} /> Show in folder</button>
              <button type="button" className="btn primary" onClick={async () => report(await pc.openShot(shown.name))}><ExternalLink size={14} /> Open</button>
            </>
          }
        >
          <img className="shot-large" src={shown.url} alt="The screenshot" />
        </Modal>
      )}
    </div>
  );
}

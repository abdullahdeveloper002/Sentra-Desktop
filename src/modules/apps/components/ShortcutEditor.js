"use client";

import { useState } from "react";
import { FolderOpen } from "lucide-react";
import Modal from "@/shared/components/Modal";

// Add or change one of your own apps or websites.
export default function ShortcutEditor({ pc, shortcut, notify, onClose }) {
  const [kind, setKind] = useState(shortcut?.kind ?? "website");
  const [name, setName] = useState(shortcut?.name ?? "");
  const [address, setAddress] = useState(shortcut?.kind === "website" ? shortcut.target : "");
  const [program, setProgram] = useState(shortcut?.kind === "app" ? shortcut.target : "");
  const [error, setError] = useState("");

  async function choose() {
    const file = await pc.chooseProgram();
    if (!file) return;
    setProgram(file.path);
    setName((was) => was || file.name);
    setError("");
  }

  async function save() {
    const r = await pc.saveShortcut({ id: shortcut?.id, name, kind, target: kind === "app" ? program : address });
    if (!r.ok) return setError(r.error);
    onClose();
    notify(shortcut ? "Saved" : `${r.item.name} added. Say “Jarvis, open ${r.item.name}”`);
  }

  return (
    <Modal
      title={shortcut ? "Edit shortcut" : "Add an app or website"}
      description="It appears on this page, in routines, and Jarvis can open it."
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary">{shortcut ? "Save" : "Add"}</button>
        </>
      }
    >
      <div className="segmented" role="group" aria-label="Type">
        {[["website", "Website"], ["app", "App on this laptop"]].map(([value, label]) => (
          <button type="button" key={value} className={kind === value ? "active" : ""} aria-pressed={kind === value} onClick={() => { setKind(value); setError(""); }}>
            {label}
          </button>
        ))}
      </div>

      {kind === "website" ? (
        <label className="form-row">
          <span>Web address</span>
          <span className="field"><input autoFocus value={address} placeholder="youtube.com" onChange={(e) => setAddress(e.target.value)} /></span>
        </label>
      ) : (
        <div className="form-row">
          <span>Program</span>
          <button type="button" className="btn" onClick={choose}><FolderOpen size={14} /> {program ? "Choose another" : "Choose program…"}</button>
          {program && <small className="path">{program}</small>}
        </div>
      )}

      <label className="form-row">
        <span>Name</span>
        <span className="field"><input value={name} maxLength={40} placeholder="My website" onChange={(e) => setName(e.target.value)} /></span>
      </label>
    </Modal>
  );
}

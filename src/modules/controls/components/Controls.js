"use client";

import { useEffect, useRef, useState } from "react";
import "@/modules/controls/controls.css";
import Slider from "@/shared/components/Slider";
import { Lock, Moon, RotateCw, Power, Ban, Volume1, Volume2, VolumeX, Sun, SkipBack, Play, SkipForward } from "lucide-react";

const POWER = [
  { id: "lock", label: "Lock", hint: "Lock the screen", Icon: Lock },
  { id: "sleep", label: "Sleep", hint: "Save power", Icon: Moon },
  { id: "restart", label: "Restart", hint: "Starts in 10 seconds", Icon: RotateCw, warn: true },
  { id: "shutdown", label: "Shut down", hint: "Starts in 10 seconds", Icon: Power, warn: true },
];

const PRESETS = {
  volume: [0, 25, 50, 75, 100],
  brightness: [25, 50, 75, 100],
};

export default function Controls({ pc, notify }) {
  const [brightness, setBrightness] = useState(null); // null = loading
  const [volume, setVolume] = useState(null); // null = loading
  const timers = useRef({});

  useEffect(() => {
    pc.getBrightness().then(setBrightness);
    pc.getVolume().then(setVolume);
  }, [pc]);

  async function act(fn, doneText) {
    const r = await fn();
    if (r.ok) notify(doneText);
    else if (r.error !== "Cancelled") notify(r.error, true);
    return r;
  }

  // wait until a slider stops moving before changing the PC
  function later(name, fn) {
    clearTimeout(timers.current[name]);
    timers.current[name] = setTimeout(async () => {
      const r = await fn();
      if (!r.ok) notify(r.error, true);
    }, 300);
  }

  async function toggleMute() {
    const r = await act(() => pc.volume("togglemute"), "Sound changed");
    if (r.ok) setVolume({ supported: true, level: r.level, muted: r.muted });
  }

  function changeVolume(level) {
    setVolume({ supported: true, level, muted: false });
    later("volume", () => pc.volume(String(level)));
  }

  function changeBrightness(value) {
    setBrightness({ supported: true, value });
    later("brightness", () => pc.setBrightness(value));
  }

  const silent = volume?.supported && (volume.muted || volume.level === 0);
  const VolumeIcon = silent ? VolumeX : volume?.level < 50 ? Volume1 : Volume2;

  return (
    <div className="page">
      <div className="grid controls">
        <section className="card control">
          <div className="card-head">
            <div>
              <h2>Sound</h2>
              <p>Speaker volume and media keys</p>
            </div>
            {silent && <span className="badge warn"><VolumeX size={11} /> {volume.muted ? "Muted" : "No sound"}</span>}
          </div>
          {volume === null && <p className="muted small">Reading your speakers…</p>}
          {volume && !volume.supported && <p className="muted small">No speaker was found.</p>}
          {volume?.supported && (
            <>
              <div className="big-value">{volume.level}<small>%</small></div>
              <div className="slider-row">
                <button className={"slider-button" + (silent ? " off" : "")} onClick={toggleMute} aria-label="Mute or unmute" data-tip={volume.muted ? "Unmute" : "Mute"}>
                  <VolumeIcon size={18} />
                </button>
                <Slider size="large" quiet={volume.muted} value={volume.level} onChange={changeVolume} label="Volume" />
              </div>
              <div className="presets">
                {PRESETS.volume.map((v) => (
                  <button key={v} className={volume.level === v ? "active" : ""} onClick={() => changeVolume(v)}>{v}%</button>
                ))}
              </div>
            </>
          )}
          <div className="media">
            <button className="btn icon" onClick={() => act(() => pc.media("previous"), "Previous")} aria-label="Previous track" data-tip="Previous"><SkipBack size={15} /></button>
            <button className="btn primary" onClick={() => act(() => pc.media("playpause"), "Play / pause")}><Play size={15} /> Play / pause</button>
            <button className="btn icon" onClick={() => act(() => pc.media("next"), "Next")} aria-label="Next track" data-tip="Next"><SkipForward size={15} /></button>
          </div>
        </section>

        <section className="card control">
          <div className="card-head">
            <div>
              <h2>Display</h2>
              <p>Screen brightness</p>
            </div>
          </div>
          {brightness === null && <p className="muted small">Checking your screen…</p>}
          {brightness && !brightness.supported && (
            <p className="muted small">This screen doesn’t allow brightness control (common on desktop monitors).</p>
          )}
          {brightness?.supported && (
            <>
              <div className="big-value">{brightness.value}<small>%</small></div>
              <div className="slider-row">
                <span className="slider-button"><Sun size={18} /></span>
                <Slider size="large" min={5} value={brightness.value} onChange={changeBrightness} label="Screen brightness" />
              </div>
              <div className="presets">
                {PRESETS.brightness.map((v) => (
                  <button key={v} className={brightness.value === v ? "active" : ""} onClick={() => changeBrightness(v)}>{v}%</button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Power</h2>
            <p>Sleep, restart and shut down ask you first</p>
          </div>
          <button className="btn small ghost" onClick={() => act(() => pc.power("cancel"), "Shutdown cancelled")}>
            <Ban size={13} /> Cancel a shutdown
          </button>
        </div>
        <div className="grid power">
          {POWER.map(({ id, label, hint, Icon, warn }) => (
            <button key={id} className={"power-item" + (warn ? " warn" : "")} onClick={() => act(() => pc.power(id), `${label} done`)}>
              <span><Icon size={17} /></span>
              <b>{label}</b>
              <small>{hint}</small>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

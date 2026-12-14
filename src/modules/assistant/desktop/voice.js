// Starts and stops the microphone listener (stt.ps1) and passes what it hears
// to the window.

const { spawn } = require("node:child_process");
const path = require("node:path");

const SCRIPT = path.join(__dirname, "stt.ps1");

function createVoice({ emit }) {
  let child = null;

  function stop() {
    if (!child) return;
    const old = child;
    child = null; // so its "exit" isn't reported as a crash
    old.kill();
    emit({ type: "voice-status", state: "stopped" });
  }

  function start(mode) {
    stop();
    const safeMode = mode === "always" ? "always" : "wake";
    const proc = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", SCRIPT, "-Mode", safeMode],
      { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] }
    );
    child = proc;
    emit({ type: "voice-status", state: "starting" });

    let buffer = "";
    let failed = false;
    proc.stdout.setEncoding("utf8");
    proc.stdout.on("data", (chunk) => {
      if (child !== proc) return;
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const line of lines) {
        try {
          const event = JSON.parse(line.replace(/^﻿/, ""));
          if (event.state === "error") failed = true;
          emit(event);
        } catch {
          // not one of our JSON lines
        }
      }
    });
    proc.on("exit", () => {
      if (child !== proc) return;
      child = null;
      if (!failed) emit({ type: "voice-status", state: "stopped" });
    });
    return { ok: true };
  }

  return { start, stop };
}

module.exports = { createVoice };

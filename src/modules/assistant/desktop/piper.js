// Speaks a sentence with Piper running on this laptop. Piper stays open between
// sentences (opening it takes a second), and answers each line with a WAV file.

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const BLOCKED = new Set(["EACCES", "EPERM", "UNKNOWN"]);

// plain words only: no markdown marks, no line breaks
function speakable(text) {
  return String(text ?? "")
    .replace(/[`*_#>~|]+/g, " ")
    .replace(/[\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
}

function createPiper({ paths }) {
  let child = null;
  let waiting = []; // who is waiting for a file, oldest first
  let buffer = "";
  let line = Promise.resolve();
  const temp = path.resolve(paths.temp);

  function failAll(error) {
    const list = waiting;
    waiting = [];
    for (const w of list) {
      clearTimeout(w.timer);
      w.resolve({ ok: false, error });
    }
  }

  let startError = "";

  function start() {
    if (child) return true;
    startError = "";
    if (!fs.existsSync(paths.piperExe) || !fs.existsSync(paths.voiceModel) || !fs.existsSync(paths.voiceConfig)) return false;
    fs.mkdirSync(temp, { recursive: true });
    let proc;
    try {
      proc = spawn(
        paths.piperExe,
        ["--model", paths.voiceModel, "--config", paths.voiceConfig, "--json-input", "--output_dir", temp, "--quiet"],
        { cwd: path.dirname(paths.piperExe), windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }
      );
    } catch (err) {
      // Windows can refuse right away
      startError = BLOCKED.has(err.code) ? "blocked" : "failed";
      return false;
    }
    child = proc;
    buffer = "";
    proc.stderr.resume(); // read and ignore, so it never fills up and stops
    proc.stdin.on("error", () => {});
    proc.stdout.setEncoding("utf8");
    proc.stdout.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const file of lines.map((l) => l.trim()).filter(Boolean)) deliver(file);
    });
    proc.on("error", (err) => {
      if (child === proc) child = null;
      failAll(BLOCKED.has(err.code) ? "blocked" : "failed");
    });
    proc.on("exit", () => {
      if (child === proc) child = null;
      failAll("failed");
    });
    return true;
  }

  function deliver(file) {
    const w = waiting.shift();
    if (!w) return;
    clearTimeout(w.timer);
    const full = path.resolve(file);
    // only read a file Piper made in our own folder
    if (!full.startsWith(temp + path.sep) || !full.endsWith(".wav")) return w.resolve({ ok: false, error: "failed" });
    try {
      const audio = fs.readFileSync(full);
      fs.rmSync(full, { force: true });
      w.resolve({ ok: true, audio });
    } catch {
      w.resolve({ ok: false, error: "failed" });
    }
  }

  function once(text) {
    return new Promise((resolve) => {
      if (!start()) return resolve({ ok: false, error: startError || "not-installed" });
      const timer = setTimeout(() => {
        // stuck: start again next time
        const proc = child;
        child = null;
        proc?.kill();
        failAll("failed");
      }, 60000);
      waiting.push({ resolve, timer });
      child.stdin.write(JSON.stringify({ text }) + "\n");
    });
  }

  function speak(text) {
    const clean = speakable(text);
    if (!clean) return Promise.resolve({ ok: true, audio: null });
    const result = line.then(() => once(clean));
    line = result.catch(() => {});
    return result;
  }

  // open Piper in advance, so the first sentence is not slow
  const warm = () => ({ ok: start(), error: startError || undefined });

  function stop() {
    const proc = child;
    child = null;
    proc?.kill();
    failAll("failed");
    fs.rm(temp, { recursive: true, force: true }, () => {});
  }

  return { speak, warm, stop };
}

module.exports = { createPiper, speakable };

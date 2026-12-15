// The "better voice" pack: Whisper (listens) and Piper (speaks).
// It is too big to put in the installer (about 160 MB), so it is downloaded once,
// when you press the button in Voice settings. After that it works offline.
//
// Every file has a fixed fingerprint (SHA-256). A file that does not match is thrown
// away, so only these exact files can ever be run.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFile } = require("node:child_process");
const { patchVoiceConfig } = require("../voice-logic");

const WHISPER = "https://github.com/ggml-org/whisper.cpp/releases/download/b5907";
const PIPER = "https://github.com/rhasspy/piper/releases/download/2023.11.14-2";
const HF = "https://huggingface.co";
const VOICE = "en_GB-alan-medium";

const MANIFEST = [
  {
    id: "whisper", label: "Listening program", dir: "whisper", zip: true, size: 9168428,
    url: `${WHISPER}/whisper-bin-x64.zip`,
    sha256: "ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b",
    needs: ["whisper/Release/whisper-cli.exe"],
  },
  {
    id: "whisper-model", label: "Listening model", size: 59721011,
    url: `${HF}/ggerganov/whisper.cpp/resolve/main/ggml-base.en-q5_1.bin`,
    sha256: "4baf70dd0d7c4247ba2b81fafd9c01005ac77c2f9ef064e00dcf195d0e2fdd2f",
    file: "models/ggml-base.en-q5_1.bin",
  },
  {
    id: "piper", label: "Speaking program", dir: "piper", zip: true, size: 22477236,
    url: `${PIPER}/piper_windows_amd64.zip`,
    sha256: "f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea",
    needs: ["piper/piper/piper.exe"],
  },
  {
    id: "voice", label: "British voice", size: 63221984,
    url: `${HF}/rhasspy/piper-voices/resolve/main/en/en_GB/alan/medium/${VOICE}.onnx`,
    sha256: "149984ff0aedb53d9d5a0051f5ce5d0532bca5237d7a8f16ec624d4d98904dd1",
    file: `voices/${VOICE}.onnx`,
  },
  {
    id: "voice-config", label: "Voice settings", size: 6251,
    url: `${HF}/rhasspy/piper-voices/resolve/main/en/en_GB/alan/medium/${VOICE}.onnx.json`,
    sha256: "7031e69a78c5341023de991664157704abc5c2e1e8068cdf0e91c7338fcfe685",
    file: `voices/${VOICE}.onnx.json`,
    then: "patch",
  },
];

const PATCHED = `voices/${VOICE}.fixed.json`;

// where each program lives once installed
function pathsIn(dir) {
  const at = (...p) => path.join(dir, ...p);
  return {
    whisperExe: at("whisper", "Release", "whisper-cli.exe"),
    whisperModel: at("models", "ggml-base.en-q5_1.bin"),
    piperExe: at("piper", "piper", "piper.exe"),
    voiceModel: at("voices", `${VOICE}.onnx`),
    voiceConfig: at(PATCHED),
    temp: at("temp"),
  };
}

const unzip = (zip, into) =>
  new Promise((resolve, reject) => {
    fs.mkdirSync(into, { recursive: true });
    // tar.exe comes with Windows 10 and 11 and also opens .zip files (the full path, so no other "tar" is picked)
    const tar = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
    execFile(tar, ["-xf", zip, "-C", into], { windowsHide: true, timeout: 120000 }, (err) => (err ? reject(err) : resolve()));
  });

function createVoicePack({ dir, emit = () => {}, manifest = MANIFEST, fetchFile = fetch, extract = unzip }) {
  let installing = false;
  let abort = null;
  let progress = { percent: 0, label: "" };
  let lastError = "";

  const file = (...p) => path.join(dir, ...p);
  const has = (part) => (part.needs || [part.file]).every((p) => fs.existsSync(file(...p.split("/")))) && (!part.then || fs.existsSync(file(PATCHED)));
  const total = manifest.reduce((sum, part) => sum + part.size, 0);

  function status() {
    const missing = manifest.filter((part) => !has(part));
    return {
      installed: missing.length === 0,
      installing,
      percent: progress.percent,
      label: progress.label,
      megabytes: Math.round(total / 1e6),
      error: lastError,
    };
  }
  const say = () => emit({ type: "voicepack", ...status() });

  async function download(part, doneBefore) {
    const target = file(part.zip ? `${part.id}.zip` : part.file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const res = await fetchFile(part.url, { signal: abort.signal });
    if (!res.ok || !res.body) throw new Error(`The download failed (${res.status})`);

    const hash = crypto.createHash("sha256");
    const out = fs.createWriteStream(`${target}.part`);
    let got = 0;
    try {
      for await (const chunk of res.body) {
        hash.update(chunk);
        got += chunk.length;
        if (!out.write(chunk)) await new Promise((resolve) => out.once("drain", resolve));
        progress = { percent: Math.min(99, Math.round(((doneBefore + got) / total) * 100)), label: part.label };
        say();
      }
    } catch (err) {
      out.destroy();
      fs.rmSync(`${target}.part`, { force: true }); // never keep half a file
      throw err;
    }
    await new Promise((resolve) => out.end(resolve));
    if (hash.digest("hex") !== part.sha256) {
      fs.rmSync(`${target}.part`, { force: true });
      throw new Error(`${part.label} did not match the expected file, so it was not used`);
    }
    fs.renameSync(`${target}.part`, target);

    if (part.zip) {
      const into = file(part.dir);
      fs.rmSync(into, { recursive: true, force: true });
      await extract(target, into);
      fs.rmSync(target, { force: true });
    }
    if (part.then === "patch") {
      const config = JSON.parse(fs.readFileSync(target, "utf8"));
      fs.writeFileSync(file(PATCHED), JSON.stringify(patchVoiceConfig(config)));
    }
  }

  async function install() {
    if (installing) return { ok: true };
    installing = true;
    abort = new AbortController();
    lastError = "";
    progress = { percent: 0, label: manifest[0].label };
    say();
    try {
      let done = 0;
      for (const part of manifest) {
        if (!has(part)) await download(part, done);
        done += part.size;
      }
      progress = { percent: 100, label: "" };
      return { ok: true };
    } catch (err) {
      lastError = abort.signal.aborted ? "" : `Could not finish: ${err.message}`;
      return { ok: false, error: lastError || "Cancelled" };
    } finally {
      installing = false;
      abort = null;
      say();
    }
  }

  function cancel() {
    abort?.abort();
    return { ok: true };
  }

  function remove() {
    if (installing) return { ok: false, error: "Wait for the download to finish, or cancel it first" };
    for (const part of manifest) fs.rmSync(file(part.dir || path.dirname(part.file)), { recursive: true, force: true });
    fs.rmSync(file("temp"), { recursive: true, force: true });
    lastError = "";
    progress = { percent: 0, label: "" };
    say();
    return { ok: true };
  }

  return { status, install, cancel, remove, paths: pathsIn(dir) };
}

module.exports = { createVoicePack, MANIFEST, pathsIn };

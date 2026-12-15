// Turns one recorded sentence into text, with whisper.cpp running on this laptop.
// Nothing leaves the PC. One sentence at a time, in the order they were said.

const { execFile } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { audioContext, RATE } = require("../voice-logic");

const BYTES_PER_SECOND = RATE * 2;
const LONGEST = 16 * BYTES_PER_SECOND;
const SHORTEST = 0.3 * BYTES_PER_SECOND;
const BLOCKED = new Set(["EACCES", "EPERM", "UNKNOWN"]); // how Windows says "an app-control rule stopped this file"

// a WAV file is a 44-byte header followed by the sound
function wavFile(pcm, rate = RATE) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // plain PCM
  head.writeUInt16LE(1, 22); // one channel
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, Buffer.from(pcm.buffer, pcm.byteOffset, pcm.length)]);
}

function createWhisper({ paths }) {
  let line = Promise.resolve();
  let waiting = 0;
  let counter = 0;
  const threads = String(Math.max(2, Math.min(4, os.cpus().length - 2)));

  function run(pcm) {
    fs.mkdirSync(paths.temp, { recursive: true });
    const wav = path.join(paths.temp, `heard-${process.pid}-${++counter}.wav`);
    fs.writeFileSync(wav, wavFile(pcm));
    const args = [
      "-m", paths.whisperModel, "-f", wav,
      "-l", "en", "-nt", "-np", "-t", threads,
      "-bs", "1", "-bo", "1", "-nf", "-sns", // quick and plain: no second tries, no sounds-of-the-room
      "-ac", String(audioContext(pcm.length / BYTES_PER_SECOND)),
      "--prompt", "Jarvis.", // so the name is spelled the way we expect
    ];
    return new Promise((resolve) => {
      const fail = (err) => {
        fs.rm(wav, { force: true }, () => {});
        resolve({ ok: false, error: BLOCKED.has(err.code) ? "blocked" : "failed", detail: String(err.message).slice(0, 200) });
      };
      try {
        // the very first run can take a while: Windows checks a new program once
        execFile(paths.whisperExe, args, { windowsHide: true, timeout: 90000, cwd: path.dirname(paths.whisperExe), maxBuffer: 1e6, encoding: "utf8" }, (err, stdout) => {
          if (err) return fail(err);
          fs.rm(wav, { force: true }, () => {});
          resolve({ ok: true, text: String(stdout).replace(/\s+/g, " ").trim() });
        });
      } catch (err) {
        fail(err); // Windows can refuse right away, and then nothing else is called
      }
    });
  }

  // `bytes`: 16-bit sound, 16 000 a second, one channel
  function transcribe(bytes) {
    if (!ArrayBuffer.isView(bytes) || bytes.byteLength % 2 !== 0) return Promise.resolve({ ok: false, error: "bad-audio" });
    if (bytes.byteLength < SHORTEST) return Promise.resolve({ ok: true, text: "" });
    if (bytes.byteLength > LONGEST) return Promise.resolve({ ok: false, error: "too-long" });
    if (waiting >= 3) return Promise.resolve({ ok: false, error: "busy" }); // don't pile up if it falls behind
    if (!fs.existsSync(paths.whisperExe) || !fs.existsSync(paths.whisperModel)) return Promise.resolve({ ok: false, error: "not-installed" });

    // copy, so the sound can't change while it waits
    const pcm = new Uint8Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    waiting++;
    const result = line.then(() => run(pcm));
    line = result.finally(() => {
      waiting--;
    });
    return result;
  }

  return { transcribe };
}

module.exports = { createWhisper, wavFile };

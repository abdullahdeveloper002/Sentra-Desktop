// The small, plain pieces of the "better voice" (Whisper to listen, Piper to speak).
// No Electron and no browser needed here, so they can be tested with plain Node and
// used by both the window and the PC side.

const RATE = 16000; // Whisper listens to 16 000 samples a second
const FRAME = 320; // 20 milliseconds

// ---------------------------------------------------------------- finding sentences

// Cuts the microphone stream into sentences. Give it one 20 ms frame at a time.
// It learns how noisy the room is, starts when someone talks, and ends after a
// short silence. While `mute` is true (Jarvis is talking) it throws everything away,
// so Jarvis never answers its own voice.
function createSegmenter({ endSilence = 35, minSpeech = 12, maxFrames = 750, preRoll = 15 } = {}) {
  let floor = 0.004; // how loud the quiet room is
  let level = 0;
  let before = []; // the last few frames, so the first word is not cut off
  let frames = null; // the sentence so far (null = nobody is talking)
  let loud = 0;
  let run = 0;
  let quiet = 0;

  const reset = () => {
    frames = null;
    before = [];
    loud = run = quiet = 0;
  };

  function push(frame, { mute = false } = {}) {
    let sum = 0;
    for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    const rms = Math.sqrt(sum / frame.length);
    level = level * 0.8 + rms * 0.2;

    if (mute) {
      reset();
      return { level, utterance: null };
    }

    const threshold = Math.max(0.012, floor * 3.5);
    const isLoud = rms > threshold;
    if (frames === null && rms < threshold) floor = Math.min(0.05, floor * 0.98 + rms * 0.02);

    if (frames === null) {
      before.push(frame);
      if (before.length > preRoll) before.shift();
      run = isLoud ? run + 1 : 0;
      if (run >= 3) {
        frames = [...before];
        before = [];
        loud = run;
        quiet = 0;
      }
      return { level, utterance: null };
    }

    frames.push(frame);
    if (isLoud) {
      loud++;
      quiet = 0;
    } else {
      quiet++;
    }
    if (quiet < endSilence && frames.length < maxFrames) return { level, utterance: null };

    const keep = frames.length - Math.max(0, quiet - 10); // leave 200 ms of silence at the end
    const done = loud >= minSpeech ? join(frames.slice(0, keep)) : null;
    reset();
    return { level, utterance: done };
  }

  return { push, reset };
}

function join(frames) {
  const out = new Float32Array(frames.reduce((n, f) => n + f.length, 0));
  let at = 0;
  for (const f of frames) {
    out.set(f, at);
    at += f.length;
  }
  return out;
}

// microphone numbers (-1 to 1) -> 16-bit numbers, as bytes (what the WAV file holds)
function toInt16Bytes(samples) {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return bytes;
}

// Whisper looks at 30 seconds by default. A short sentence needs far less, which is
// about twice as fast on a laptop without a graphics card.
function audioContext(seconds) {
  return Math.min(1500, Math.max(384, Math.ceil(seconds * 50) + 150));
}

// ---------------------------------------------------------------- what Whisper heard

// Whisper sometimes "hears" these in silence or noise.
const GHOSTS = new Set([
  "you", "thank you", "thanks", "thanks for watching", "thank you for watching", "bye", "bye bye", "so",
  "okay", "ok", "oh", "uh", "um", "hmm", "mm", "the", "i", "yeah", "music", "applause", "silence",
  "subtitles by the amara.org community", "please subscribe", "like and subscribe",
]);

function cleanTranscript(text) {
  let t = String(text ?? "")
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|♪[^♪]*♪?/g, " ") // [BLANK_AUDIO], (music), *sighs*
    .replace(/\s+/g, " ")
    .trim();
  const plain = t.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
  if (plain.length < 2 || GHOSTS.has(plain)) return "";
  if (/^(.{1,12}?)(?: \1){3,}$/i.test(plain)) return ""; // the same word again and again
  return t;
}

// Does the sentence start with the name? Whisper sometimes spells it a little differently.
const WAKE = /^\W*(?:(?:hey|ok|okay|hi|hello)\W+)?(?:jarvis|jervis|jarvus|jarves|jarvas|javis|garvis|jarvice)\b/i;
const isWake = (text) => WAKE.test(String(text ?? ""));

// ---------------------------------------------------------------- the speaking voice

// Piper's older Windows program can't read five two-letter sounds that newer voice
// files list. The voice was trained without them, so leaving them out changes nothing.
function patchVoiceConfig(config) {
  const copy = JSON.parse(JSON.stringify(config));
  if (copy.phoneme_id_map) {
    copy.phoneme_id_map = Object.fromEntries(Object.entries(copy.phoneme_id_map).filter(([key]) => [...key].length === 1));
  }
  return copy;
}

// One reply -> short pieces, so the first piece can be spoken while the next is made.
function sentences(text, max = 220) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const out = [];
  for (const part of clean.split(/(?<=[.!?])\s+/)) {
    const last = out[out.length - 1];
    if (last && (last.length < 25 || part.length < 12) && last.length + part.length < max) out[out.length - 1] = `${last} ${part}`;
    else out.push(part);
  }
  return out.flatMap((p) => (p.length <= max ? [p] : p.match(new RegExp(`.{1,${max}}(?:\\s|$)`, "g")).map((s) => s.trim())));
}

module.exports = {
  RATE, FRAME, createSegmenter, toInt16Bytes, audioContext, cleanTranscript, isWake, patchVoiceConfig, sentences,
};

const test = require("node:test");
const assert = require("node:assert/strict");
const { wavFile } = require("./desktop/whisper");
const { createSegmenter, toInt16Bytes, audioContext, cleanTranscript, isWake, patchVoiceConfig, sentences, FRAME } = require("./voice-logic");

const frame = (amount) => Float32Array.from({ length: FRAME }, (_, i) => amount * Math.sin(i / 3));
const feed = (seg, amount, count, options) => {
  const found = [];
  for (let i = 0; i < count; i++) {
    const { utterance } = seg.push(frame(amount), options);
    if (utterance) found.push(utterance);
  }
  return found;
};

test("a spoken sentence between two silences comes out once", () => {
  const seg = createSegmenter();
  assert.equal(feed(seg, 0.002, 50).length, 0);
  assert.equal(feed(seg, 0.2, 60).length, 0); // still talking
  const found = feed(seg, 0.002, 60);
  assert.equal(found.length, 1);
  assert.ok(found[0].length >= 60 * FRAME, "keeps the whole sentence");
  assert.ok(found[0].length < 140 * FRAME, "does not keep seconds of silence");
});

test("the first word is not cut off (a little sound before it is kept)", () => {
  const seg = createSegmenter();
  feed(seg, 0.002, 40);
  feed(seg, 0.2, 30);
  const [sentence] = feed(seg, 0.002, 60);
  assert.ok(sentence.length >= (30 + 12) * FRAME);
});

test("a short click or cough is not a sentence", () => {
  const seg = createSegmenter();
  feed(seg, 0.002, 40);
  assert.equal(feed(seg, 0.3, 4).length + feed(seg, 0.002, 80).length, 0);
});

test("while Jarvis is talking, nothing is kept", () => {
  const seg = createSegmenter();
  assert.equal(feed(seg, 0.2, 80, { mute: true }).length + feed(seg, 0.002, 80).length, 0);
});

test("a very long sentence is cut at the limit", () => {
  const seg = createSegmenter({ maxFrames: 100 });
  const found = feed(seg, 0.2, 130);
  assert.equal(found.length, 1);
  assert.equal(found[0].length, 100 * FRAME);
});

test("a noisy room raises the bar, so steady hum is not speech", () => {
  const seg = createSegmenter();
  feed(seg, 0.02, 120); // hum
  assert.equal(feed(seg, 0.02, 100).length, 0);
});

test("sound is turned into 16-bit bytes and a WAV file", () => {
  const bytes = toInt16Bytes(Float32Array.of(0, 1, -1, 2));
  const view = new DataView(bytes.buffer);
  assert.deepEqual([0, 1, 2, 3].map((i) => view.getInt16(i * 2, true)), [0, 32767, -32768, 32767]);
  const wav = wavFile(bytes, 16000);
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  assert.equal(wav.toString("ascii", 8, 12), "WAVE");
  assert.equal(wav.readUInt32LE(24), 16000);
  assert.equal(wav.readUInt32LE(40), 8);
  assert.equal(wav.length, 44 + 8);
});

test("Whisper looks at only as much sound as there is", () => {
  assert.equal(audioContext(1), 384);
  assert.equal(audioContext(8), 550);
  assert.equal(audioContext(60), 1500);
});

test("noise words and empty tags are dropped, real sentences are kept", () => {
  for (const ghost of ["", " ", "[BLANK_AUDIO]", "(music)", "Thank you.", "you", "Thanks for watching!", "*sighs*", "...", "a", "yes yes yes yes yes"]) {
    assert.equal(cleanTranscript(ghost), "", JSON.stringify(ghost));
  }
  assert.equal(cleanTranscript(" Jarvis,  volume up. "), "Jarvis, volume up.");
  assert.equal(cleanTranscript("Open Chrome [BLANK_AUDIO]"), "Open Chrome");
  assert.equal(cleanTranscript("Turn the volume to 50%."), "Turn the volume to 50%.");
});

test("the name is found at the start, with its usual mis-spellings", () => {
  for (const yes of ["Jarvis, volume up", "hey Jarvis what time is it", "Okay, Jarvis open Chrome", "jarvis", "Jervis, lock the screen", "  Hello Jarvis!"]) {
    assert.equal(isWake(yes), true, yes);
  }
  for (const no of ["volume up", "tell Jarvis to wait", "Travis is here", "", null]) {
    assert.equal(isWake(no), false, String(no));
  }
});

test("the voice file loses only the five two-letter sounds", () => {
  const original = { audio: { sample_rate: 22050 }, phoneme_id_map: { a: [1], "ɪ": [2], "aɪ": [161], "oʊ": [165] } };
  const fixed = patchVoiceConfig(original);
  assert.deepEqual(Object.keys(fixed.phoneme_id_map), ["a", "ɪ"]);
  assert.equal(fixed.audio.sample_rate, 22050);
  assert.equal(Object.keys(original.phoneme_id_map).length, 4, "the original is not changed");
});

test("a reply is cut into sentences for speaking", () => {
  assert.deepEqual(sentences(""), []);
  assert.deepEqual(sentences("Done."), ["Done."]);
  assert.deepEqual(
    sentences("Right away. I have turned the volume up to fifty percent. Anything else?"),
    ["Right away. I have turned the volume up to fifty percent.", "Anything else?"]
  );
  assert.deepEqual(sentences("The value is 50.5 percent today and tomorrow."), ["The value is 50.5 percent today and tomorrow."]);
  const long = sentences("word ".repeat(120));
  assert.ok(long.length > 1 && long.every((s) => s.length <= 221));
});

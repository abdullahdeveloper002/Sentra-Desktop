const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { createVoicePack, MANIFEST } = require("./voicepack");
const { createPiper, speakable } = require("./piper");
const { createWhisper } = require("./whisper");

const sha = (data) => crypto.createHash("sha256").update(data).digest("hex");

// a tiny web server on this PC that serves a few small files
async function withServer(files, run) {
  const server = http.createServer((req, res) => {
    const data = files[req.url];
    if (!data) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Length": data.length }).end(data);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
  }
}

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), "voicepack-test-"));
const config = JSON.stringify({ audio: { sample_rate: 22050 }, phoneme_id_map: { a: [1], "aɪ": [161] } });

function manifestFor(base, files) {
  return [
    { id: "model", label: "Model", size: files["/model.bin"].length, url: `${base}/model.bin`, sha256: sha(files["/model.bin"]), file: "models/model.bin" },
    { id: "zip", label: "Program", dir: "prog", zip: true, size: files["/prog.zip"].length, url: `${base}/prog.zip`, sha256: sha(files["/prog.zip"]), needs: ["prog/run.exe"] },
    { id: "cfg", label: "Settings", size: files["/cfg.json"].length, url: `${base}/cfg.json`, sha256: sha(files["/cfg.json"]), file: "voices/v.onnx.json", then: "patch" },
  ];
}

// stands in for tar.exe: "unzips" by writing the one file the program needs
const fakeExtract = async (_zip, into) => {
  fs.mkdirSync(path.join(into), { recursive: true });
  fs.writeFileSync(path.join(into, "run.exe"), "program");
};

test("the real list: five pieces, https only, every one has a fingerprint", () => {
  assert.equal(MANIFEST.length, 5);
  for (const part of MANIFEST) {
    assert.match(part.url, /^https:\/\/(github\.com|huggingface\.co)\//);
    assert.match(part.sha256, /^[0-9a-f]{64}$/);
    assert.ok(part.size > 0);
  }
});

test("downloads, checks, unpacks and fixes the voice settings", async () => {
  const files = { "/model.bin": Buffer.from("model-data"), "/prog.zip": Buffer.from("zip-data"), "/cfg.json": Buffer.from(config) };
  await withServer(files, async (base) => {
    const dir = tempDir();
    const events = [];
    const pack = createVoicePack({ dir, emit: (e) => events.push(e), manifest: manifestFor(base, files), extract: fakeExtract });
    assert.equal(pack.status().installed, false);

    assert.deepEqual(await pack.install(), { ok: true });
    const status = pack.status();
    assert.equal(status.installed, true);
    assert.equal(status.installing, false);
    assert.equal(status.error, "");
    assert.ok(events.some((e) => e.installing && e.label), "shows progress while working");
    assert.ok(fs.existsSync(path.join(dir, "models", "model.bin")));
    assert.ok(!fs.existsSync(path.join(dir, "zip.zip")), "the .zip is removed after unpacking");
    const fixed = JSON.parse(fs.readFileSync(pack.paths.voiceConfig, "utf8"));
    assert.deepEqual(Object.keys(fixed.phoneme_id_map), ["a"]);

    // already there: pressing it again changes nothing
    assert.deepEqual(await pack.install(), { ok: true });
    assert.equal(pack.status().installed, true);

    assert.deepEqual(pack.remove(), { ok: true });
    assert.equal(pack.status().installed, false);
    assert.ok(!fs.existsSync(path.join(dir, "models")));
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

test("a file that does not match its fingerprint is thrown away", async () => {
  const files = { "/model.bin": Buffer.from("model-data"), "/prog.zip": Buffer.from("zip-data"), "/cfg.json": Buffer.from(config) };
  await withServer(files, async (base) => {
    const manifest = manifestFor(base, files);
    manifest[0].sha256 = sha("something else");
    const dir = tempDir();
    const pack = createVoicePack({ dir, manifest, extract: fakeExtract });
    const result = await pack.install();
    assert.equal(result.ok, false);
    assert.match(result.error, /did not match/);
    assert.equal(pack.status().installed, false);
    assert.ok(!fs.existsSync(path.join(dir, "models", "model.bin")), "the bad file is not kept");
    assert.ok(!fs.existsSync(path.join(dir, "models", "model.bin.part")), "and no half file is left");
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

test("a missing file gives a clear message", async () => {
  const files = { "/model.bin": Buffer.from("model-data"), "/prog.zip": Buffer.from("zip-data"), "/cfg.json": Buffer.from(config) };
  await withServer(files, async (base) => {
    const manifest = manifestFor(base, files);
    manifest[0].url = `${base}/nope.bin`;
    const dir = tempDir();
    const pack = createVoicePack({ dir, manifest, extract: fakeExtract });
    const result = await pack.install();
    assert.equal(result.ok, false);
    assert.match(result.error, /404/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

test("the sound functions say 'not installed' instead of failing when the pack is missing", async () => {
  const dir = tempDir();
  const pack = createVoicePack({ dir, manifest: MANIFEST });
  const piper = createPiper({ paths: pack.paths });
  const whisper = createWhisper({ paths: pack.paths });
  assert.deepEqual(await piper.speak("Hello"), { ok: false, error: "not-installed" });
  assert.equal(piper.warm().ok, false);
  assert.deepEqual(await whisper.transcribe(new Uint8Array(40000)), { ok: false, error: "not-installed" });
  assert.deepEqual(await piper.speak("   "), { ok: true, audio: null }, "nothing to say is not an error");
  assert.deepEqual(await whisper.transcribe(new Uint8Array(100)), { ok: true, text: "" }, "a click is too short to be words");
  assert.equal((await whisper.transcribe(new Uint8Array(3))).error, "bad-audio");
  assert.equal((await whisper.transcribe(new Uint8Array(16000 * 2 * 20))).error, "too-long");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("text for speaking is plain: no marks, no line breaks, not endless", () => {
  assert.equal(speakable("**Done.**\n\nVolume is `50`%"), "Done. Volume is 50 %");
  assert.equal(speakable(null), "");
  assert.equal(speakable("a".repeat(900)).length, 500);
});

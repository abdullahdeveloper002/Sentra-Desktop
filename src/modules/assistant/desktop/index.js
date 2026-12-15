// Assistant (Jarvis) module, PC side: listening, understanding and doing.

const path = require("node:path");
const { app } = require("electron");
const { createActions } = require("./actions");
const { createVoice } = require("./voice");
const { createVoicePack } = require("./voicepack");
const { createWhisper } = require("./whisper");
const { createPiper } = require("./piper");
const brain = require("./brain");
const ai = require("./ai");
const { createMemory } = require("./learned");
const { userStore } = require("../../../shared/desktop/store");

module.exports = function assistantModule({ emit, confirm, services }) {
  const actions = createActions({ services, emit, confirm });
  const voice = createVoice({ emit }); // the voice that comes with Windows
  const pack = createVoicePack({ dir: path.join(app.getPath("userData"), "voice-pack"), emit }); // Whisper + Piper
  const whisper = createWhisper({ paths: pack.paths });
  const piper = createPiper({ paths: pack.paths });
  const memory = createMemory({ store: userStore("learned.json", []) }); // what Jarvis learned from your answers

  // get the AI model ready a moment after start, so the first question is not slow
  const warmUp = setTimeout(() => ai.warm().catch(() => {}), 3000);

  return {
    api: {},
    handlers: {
      "pc:command": (text, history) => brain.handle({ text, history, services, actions, memory }),
      "pc:voice:start": voice.start,
      "pc:voice:stop": voice.stop,
      "pc:ai:status": ai.getStatus,

      // what Jarvis learned (shown in Settings, where you can forget things)
      "pc:learned:list": () => memory.list(),
      "pc:learned:remove": (id) => {
        const entry = memory.remove(String(id));
        return entry ? { ok: true, entry } : { ok: false, error: "Already gone" };
      },
      "pc:learned:restore": (entry) => ({ ok: memory.restore(entry) }),
      "pc:learned:clear": () => ({ ok: true, entries: memory.clear() }),

      "pc:voicepack:status": pack.status,
      "pc:voicepack:install": pack.install,
      "pc:voicepack:cancel": pack.cancel,
      "pc:voicepack:remove": () => {
        piper.stop(); // it must let go of its files first
        return pack.remove();
      },
      "pc:stt:transcribe": whisper.transcribe,
      "pc:tts:speak": piper.speak,
      "pc:tts:warm": piper.warm,
    },
    dispose: () => {
      clearTimeout(warmUp);
      voice.stop();
      piper.stop();
    },
  };
};

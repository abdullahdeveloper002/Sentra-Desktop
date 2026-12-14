// Assistant (Jarvis) module, PC side: listening, understanding and doing.

const { createActions } = require("./actions");
const { createVoice } = require("./voice");
const brain = require("./brain");
const ai = require("./ai");

module.exports = function assistantModule({ emit, confirm, services }) {
  const actions = createActions({ services, emit, confirm });
  const voice = createVoice({ emit });

  return {
    api: {},
    handlers: {
      "pc:command": (text, history) => brain.handle({ text, history, services, actions }),
      "pc:voice:start": voice.start,
      "pc:voice:stop": voice.stop,
      "pc:ai:status": ai.getStatus,
    },
    dispose: voice.stop,
  };
};

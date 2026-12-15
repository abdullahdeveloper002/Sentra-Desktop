// The safe bridge between the window and the PC.
// The window gets ONE object, `window.pc`, with only these functions.

const { contextBridge, ipcRenderer } = require("electron");

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld("pc", {
  getStats: call("pc:stats"),
  power: call("pc:power"),
  getVolume: call("pc:volume:get"),
  volume: call("pc:volume"),
  getBrightness: call("pc:brightness:get"),
  setBrightness: call("pc:brightness:set"),
  media: call("pc:media"),
  launch: call("pc:launch"),
  listProcesses: call("pc:proc:list"),
  killProcess: call("pc:proc:kill"),
  aiStatus: call("pc:ai:status"),

  // what Jarvis learned from your answers
  listLearned: call("pc:learned:list"),
  removeLearned: call("pc:learned:remove"),
  restoreLearned: call("pc:learned:restore"),
  clearLearned: call("pc:learned:clear"),

  // the assistant
  command: call("pc:command"),
  startListening: call("pc:voice:start"),
  stopListening: call("pc:voice:stop"),

  // the better voice: Whisper listens, Piper speaks (downloaded once)
  voicePackStatus: call("pc:voicepack:status"),
  installVoicePack: call("pc:voicepack:install"),
  cancelVoicePack: call("pc:voicepack:cancel"),
  removeVoicePack: call("pc:voicepack:remove"),
  transcribe: call("pc:stt:transcribe"),
  speakText: call("pc:tts:speak"),
  warmVoice: call("pc:tts:warm"),

  // the small Jarvis (electron/mini.js)
  miniShare: call("pc:mini:share"),
  miniState: call("pc:mini:state"),
  miniResize: call("pc:mini:resize"),
  miniToggle: call("pc:mini:toggle"),
  miniClose: call("pc:mini:close"),
  miniSend: call("pc:mini:send"),
  miniListen: call("pc:mini:listen"),
  miniQuiet: call("pc:mini:quiet"),
  miniOpenApp: call("pc:mini:open-app"),

  // timers and "later"
  listTimers: call("pc:timers:list"),
  startTimer: call("pc:timers:start"),
  schedulePower: call("pc:timers:schedule"),
  cancelTimer: call("pc:timers:cancel"),

  // notes
  listNotes: call("pc:notes:list"),
  addNote: call("pc:notes:add"),
  updateNote: call("pc:notes:update"),
  removeNote: call("pc:notes:remove"),
  restoreNote: call("pc:notes:restore"),

  // your own apps and websites
  listShortcuts: call("pc:shortcuts:list"),
  chooseProgram: call("pc:shortcuts:choose"),
  saveShortcut: call("pc:shortcuts:save"),
  removeShortcut: call("pc:shortcuts:remove"),
  restoreShortcut: call("pc:shortcuts:restore"),
  openShortcut: call("pc:shortcuts:open"),

  // routines
  listRoutines: call("pc:routines:list"),
  saveRoutine: call("pc:routines:save"),
  removeRoutine: call("pc:routines:remove"),
  restoreRoutine: call("pc:routines:restore"),
  runRoutine: call("pc:routines:run"),

  // screenshots
  listShots: call("pc:shots:list"),
  takeShot: call("pc:shots:capture"),
  previewShot: call("pc:shots:preview"),
  openShot: call("pc:shots:open"),
  revealShot: call("pc:shots:reveal"),
  removeShot: call("pc:shots:remove"),
  openShotsFolder: call("pc:shots:folder"),

  // finding files, cleaning up, settings
  findFiles: call("pc:files:search"),
  openFile: call("pc:files:open"),
  revealFile: call("pc:files:reveal"),
  scanCleanup: call("pc:cleanup:scan"),
  runCleanup: call("pc:cleanup:run"),
  getSettings: call("pc:settings:get"),
  setSettings: call("pc:settings:set"),

  // Windows settings
  getConnections: call("pc:system:connections"),
  setRadio: call("pc:system:radio"),
  getLook: call("pc:system:look"),
  setLook: call("pc:system:look:set"),
  getPower: call("pc:system:power"),
  setPowerPlan: call("pc:system:plan"),
  setPowerTimeout: call("pc:system:timeout"),
  getStartupApps: call("pc:system:startup"),
  setStartupApp: call("pc:system:startup:set"),
  openSettings: call("pc:system:open"),

  // the window itself
  answerConfirm: call("pc:confirm:answer"),
  setTitleBar: call("pc:titlebar"),

  // messages from the app to the window (what was heard, timers, hotkey)
  onEvent: (handler) => {
    const listener = (_e, event) => handler(event);
    ipcRenderer.on("pc:event", listener);
    return () => ipcRenderer.removeListener("pc:event", listener);
  },
});

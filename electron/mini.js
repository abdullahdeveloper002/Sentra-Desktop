// The small Jarvis: a little box that opens on top of any program (Ctrl + Alt + K).
// It has no mind of its own. The main window keeps the one conversation, the one microphone
// and the one voice; this box shows what they are doing and passes on what you type.

const { screen } = require("electron");

const WIDTH = 400;
const MIN_HEIGHT = 110;
const MAX_HEIGHT = 420;
const EDGE = 16; // distance from the corner of the screen

// open: makes a window (window.js). onHide: what to do when the box goes away.
function createMini({ open, onHide }) {
  let box = null; // made the first time it is needed, so it costs nothing until then
  let ready = null;
  let state = null; // the last thing the main window told us
  let place = null; // { x, bottom }: it grows upwards from here
  let dragged = false;
  let height = MIN_HEIGHT;
  let quitting = false;

  const alive = () => Boolean(box && !box.isDestroyed());
  const isOpen = () => alive() && box.isVisible();
  const send = (event) => alive() && box.webContents.send("pc:event", event);

  function arrange() {
    const at = place ? { x: place.x, y: place.bottom - 1 } : screen.getCursorScreenPoint();
    const area = screen.getDisplayNearestPoint(at).workArea;
    if (!place) place = { x: area.x + area.width - WIDTH - EDGE, bottom: area.y + area.height - EDGE };
    const h = Math.min(height, area.height);
    // never outside the screen, also when a monitor was unplugged
    const x = Math.round(Math.max(area.x, Math.min(place.x, area.x + area.width - WIDTH)));
    const y = Math.round(Math.max(area.y, Math.min(place.bottom, area.y + area.height) - h));
    box.setBounds({ x, y, width: WIDTH, height: h });
  }

  function create() {
    box = open("mini/", {
      width: WIDTH,
      height,
      frame: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      title: "Jarvis",
    });
    box.setAlwaysOnTop(true, "floating");
    box.on("will-move", () => (dragged = true)); // only when a person moves it
    box.on("moved", () => {
      if (!dragged) return;
      const b = box.getBounds();
      place = { x: b.x, bottom: b.y + b.height };
    });
    box.on("close", (event) => {
      if (quitting) return;
      event.preventDefault();
      hide();
    });
    ready = new Promise((resolve) => box.once("ready-to-show", resolve));
  }

  async function show() {
    if (!alive()) create();
    await ready;
    if (!alive()) return;
    if (!dragged) place = null; // the screen where the mouse is
    arrange();
    box.show();
    box.focus();
    send({ type: "mini-shown" });
  }

  function hide() {
    if (!isOpen()) return;
    box.hide();
    onHide(box.webContents);
  }

  return {
    isOpen,
    show,
    hide,
    toggle: () => (isOpen() ? hide() : show()),
    contents: () => (alive() ? box.webContents : null),
    state: () => state,
    share(next) {
      state = next;
      send({ type: "mini-state", state });
    },
    resize(wanted) {
      if (!alive() || !Number.isFinite(wanted)) return;
      const next = Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, wanted)));
      if (next === height) return;
      height = next;
      if (place) arrange();
    },
    // keeps the box out of a screenshot
    async outOfPicture(task) {
      if (!isOpen()) return task();
      box.setContentProtection(true);
      await new Promise((resolve) => setTimeout(resolve, 120));
      try {
        return await task();
      } finally {
        if (alive()) box.setContentProtection(false);
      }
    },
    quit: () => {
      quitting = true;
    },
    destroy: () => {
      if (alive()) box.destroy();
    },
  };
}

module.exports = { createMini };

// The small icon near the clock, so Jarvis can stay ready while the window is closed.

const { Tray, Menu, nativeImage } = require("electron");

// a green rounded square with a little monitor, drawn here so no image file is needed
function trayImage(size = 32) {
  const pixels = Buffer.alloc(size * size * 4); // blue, green, red, alpha
  const paint = (x, y, [r, g, b]) => pixels.set([b, g, r, 255], (y * size + x) * 4);
  const radius = 8;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.max(radius - x, x - (size - 1 - radius), 0);
      const dy = Math.max(radius - y, y - (size - 1 - radius), 0);
      if (dx * dx + dy * dy <= radius * radius) paint(x, y, [44, 138, 88]);
    }
  }
  const box = (x1, y1, x2, y2) => {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) paint(x, y, [255, 255, 255]);
  };
  box(7, 8, 24, 10);
  box(7, 18, 24, 20);
  box(7, 8, 9, 20);
  box(22, 8, 24, 20);
  box(14, 21, 17, 23);
  box(10, 24, 21, 25);
  return nativeImage.createFromBitmap(pixels, { width: size, height: size, scaleFactor: 2 });
}

function createTray({ onOpen, onMini, onListen, onQuit }) {
  const tray = new Tray(trayImage());
  tray.setToolTip("Sentra Desktop");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open", click: onOpen },
      { label: "Small Jarvis", click: onMini },
      { label: "Microphone on / off", click: onListen },
      { type: "separator" },
      { label: "Quit", click: onQuit },
    ])
  );
  tray.on("click", onOpen);
  return tray;
}

module.exports = { createTray };

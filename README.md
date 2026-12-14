# PC Control Center — with Jarvis

A desktop app (Electron + Next.js) that monitors and controls this Windows laptop.
Everything runs on the laptop. Your voice is not uploaded anywhere.

## Start it

```
cd "C:\Users\Tech SOL\Documents\PC Control Center"
npm start
```

`npm start` builds the app and opens it. While changing the code, use `npm run dev`
(the window updates as you save).

## Talk to Jarvis

1. Open the **Jarvis** page and press the round microphone button (or **Ctrl + Alt + J**).
2. Wait for **Listening**.
3. Say **"Jarvis"** and then the command.

| Say | What happens |
|---|---|
| "Jarvis, system status" | Speaks CPU, memory, disk and battery |
| "Jarvis, open Notepad / Chrome / downloads / YouTube" | Opens it |
| "Jarvis, close Chrome" | Closes it (asks first) |
| "Jarvis, set volume to 40" / "mute" / "louder" | Sound |
| "Jarvis, brightness 60" / "dim the screen" | Screen |
| "Jarvis, pause" / "next song" | Music and video |
| "Jarvis, take a screenshot" | Saves to Pictures\Jarvis Screenshots |
| "Jarvis, set a timer for 5 minutes" | Timer with a spoken alert |
| "Jarvis, remind me to drink water in 20 minutes" | Reminder |
| "Jarvis, take a note buy milk" / "read my notes" | Notes |
| "Jarvis, search for laptop bags" | Google search |
| "Jarvis, what time is it" / "am I online" / "battery" | Answers |
| "Jarvis, lock / sleep / restart / shut down" | Power (asks first, except lock) |
| "Jarvis, empty the recycle bin" | Asks first |
| "Jarvis, open Notepad and lower the volume" | Two commands at once |

You can also type any of these.

## Around the app

- **Ctrl + K** searches pages, apps and actions, or hands a sentence to Jarvis.
- The theme button at the top offers: same as Windows, light or dark.
- **Ctrl + B**, or the button at the top of the sidebar, collapses or expands the sidebar.
- Jarvis's voice panel on the right has its own button to close and reopen it.
- **Apps** and **Programs** show cards or a list; switch at the top right.
- The bottom of the sidebar shows processor and memory use.

The **Everything** setting acts on every sentence without the word "Jarvis".
Use it only in a quiet room.

## Optional: a smarter brain with Ollama

Without Ollama, Jarvis understands the commands above. With it, you can also chat and
phrase things any way you like.

1. Install from https://ollama.com/download
2. Run `ollama pull llama3.2`

The app notices it by itself. On a busy PC with little free memory, answers will be slow.

## If something doesn't work

- **No spoken replies:** unmute the speakers (the Jarvis page shows a button).
- **Microphone won't start:** Windows Settings → Privacy & security → Microphone →
  turn on "Let desktop apps access your microphone".
- **Mishears you:** speak clearly, close to the laptop. The built-in Windows recogniser
  is English only and less accurate than online assistants.

## Where things are

The project is **module based**: one folder per feature.

```
electron/                 starts the app
  main.js                 plugs in the modules
  window.js               the window and popups
  preload.js              the safe bridge to the screens
src/
  app/                    the Next.js page and layout
  modules/
    assistant/            Jarvis: voice, sentences, actions, Ollama
    dashboard/            processor, memory, disk, battery
    controls/             power, volume, brightness, media
    apps/                 apps, folders, websites, search
    programs/             running programs
    notes/                notes
    timers/               timers and reminders
    screenshot/           screenshots
    palette/              the Ctrl + K search box
  shared/                 sidebar, theme button, design system, small helpers
```

Inside a module:

| Part | Job |
|---|---|
| `components/` | The screen (runs in the window) |
| `desktop/` | The PC side (runs in Electron) |
| `index.js` | Adds the screen to the menu |
| `*.css` | The module's styles |

Notes, timers and screenshot have no screen of their own; Jarvis uses them.

**To add a feature:** make a folder in `src/modules`. For its PC side, add `desktop/index.js`
and plug it into `electron/main.js`, and give the screen a function in `electron/preload.js`.
For its screen, add `index.js` and list it in `src/app/page.js`.

Run the tests with `npm test`.

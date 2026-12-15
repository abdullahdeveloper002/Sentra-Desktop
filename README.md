# Sentra Desktop — with Jarvis

A desktop app (Electron + Next.js) that monitors and controls this Windows laptop.
Everything runs on the laptop. Your voice is not uploaded anywhere.

## Start it

```
cd "C:\Users\Tech SOL\Documents\PC Control Center"
npm start
```

`npm start` builds the app and opens it. While changing the code, use `npm run dev`
(the window updates as you save). Only the screens
update that way: after a change in `electron/` or any `desktop/` folder, press Ctrl + C and
start it again.

## Make an installer

```
npm run dist
```

This builds `release\Sentra-Desktop-Setup-1.0.0.msi` (about 105 MB). Copy that one file to
any Windows 10 or 11 PC and double-click it: a short wizard installs **Sentra Desktop** for the
signed-in person (no administrator needed), adds Start Menu and Desktop shortcuts, and it shows as
"Sentra Desktop" in Task Manager. Change `version` in `package.json` before making a new one.
Run the command in PowerShell or Command Prompt.

- **Your data stays.** Routines, notes and settings live in `%APPDATA%\pc-control-center`,
  the same place as `npm run dev`, and removing the app does not delete them.
- **Warnings on other PCs.** The installer is not signed, so Windows SmartScreen says "Windows
  protected your PC": click *More info*, then *Run anyway*. To remove the warning the file must be
  signed with a code-signing certificate (bought from a certificate company; set it up in
  electron-builder).
- **Smart App Control.** A PC with Smart App Control **on** (like this one) refuses to start any new,
  unsigned program, including the installer and the installed app. Signing is the fix. Turning
  Smart App Control off also works, but Windows cannot turn it back on later.
- `npm run dist:nsis` makes a single-click `.exe` installer instead. It needs a PC with Smart
  App Control off, because it has to run the program it just built.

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
| "Jarvis, start work mode" | Runs that routine (any routine by its name) |
| "Jarvis, open my bank" | Opens an app or website you added, by its name |
| "Jarvis, turn Wi-Fi off" / "turn on dark mode" | Also Bluetooth |
| "Jarvis, find my CV" | Looks for the file and shows the Files page |
| "Jarvis, shut down in 30 minutes" | Asks first, warns a minute before (also restart, sleep) |

You can also type any of these.

Jarvis asks **Yes / Cancel** before it does any task you say or type. Buttons you
click yourself run directly. Turn this off in Settings → This app; risky actions
(shut down, closing programs, deleting) still ask.

## The pages

| Page | What you do there |
|---|---|
| **Routines** | Make "modes": which apps to open, the volume and brightness |
| **Apps** | Built-in apps, plus **Add** for your own apps and websites |
| **Files** | Search file names in Desktop, Documents, Downloads, Pictures, Music, Videos |
| **Notes** | Write, edit, copy and delete notes (delete has Undo) |
| **Timers** | Count downs, reminders, and shut down / restart / sleep later |
| **Screenshots** | See, open and delete your screenshots (deleting uses the Recycle Bin) |
| **Cleanup** | Remove temporary files older than a day, and empty the Recycle Bin |
| **Settings → Windows** | Wi-Fi, Bluetooth, dark mode, file extensions, hidden files, power plan, screen and sleep times, apps that start with Windows, and a shortcut to every other Windows setting |
| **Settings → This app** | Start with Windows, keep running by the clock, spoken warnings |

Timers and "later" actions only run while the app is running. Turn on
**Keep running when I close the window** so they are not lost when you close it.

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
    apps/                 apps, folders, websites, search, your own shortcuts
    routines/             work mode and other routines
    files/                finding files by name
    cleanup/              temporary files and Recycle Bin
    settings/             start with Windows, spoken warnings
    system/               Windows settings: Wi-Fi, look, power, startup apps
    programs/             running programs
    notes/                notes
    timers/               timers, reminders, shut down later
    screenshot/           screenshots and their gallery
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

**To add a feature:** make a folder in `src/modules`. For its PC side, add `desktop/index.js`
and plug it into `electron/main.js`, and give the screen a function in `electron/preload.js`.
For its screen, add `index.js` and list it in `src/app/page.js`.

Run the tests with `npm test`.

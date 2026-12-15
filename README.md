# Sentra Desktop — with Jarvis

A desktop app (Electron + Next.js) that monitors and controls a Windows laptop, with a voice
assistant called Jarvis. Everything runs on the laptop. Your voice is not uploaded anywhere.

It works on **Windows 10 and 11 only**.

---

## Use this on another computer

Pick **one** of the two ways. Way 1 is the easiest.

### Way 1 — Copy the installer (no coding tools needed)

1. On this computer, make the installer (once, or again after you change the code):

   ```
   npm run dist
   ```

   It makes one file: `release\Sentra-Desktop-Setup-1.0.0.msi`.
2. Copy that one file to the other computer (USB stick, Google Drive, WhatsApp, anything).
3. Double-click it and follow the short wizard.
4. Open **Sentra Desktop** from the Start Menu or the Desktop.

Windows may say **"Windows protected your PC"** because the installer is not signed.
Click **More info**, then **Run anyway**. See *Warnings on other PCs* below if it is blocked completely.

### Way 2 — Copy the code (to run it, or to keep working on it)

**Step 1. Install Node.js on the other computer.**
Go to https://nodejs.org and download the **LTS** version (Node 20 or newer). Install it with
the default options. Then **close and open your terminal again**.
To check it worked, type `node -v`. You should see a version number.

**Step 2. Copy the project folder.**
Copy the whole `PC Control Center` folder, but **leave out these four folders**. They are big
and the computer makes them again by itself:

| Leave out | Why |
|---|---|
| `node_modules` | About 880 MB. `npm install` downloads it again. |
| `.next` | Temporary build files. |
| `out` | The built app. `npm start` makes it again. |
| `release` | The installers. |

Easy ways to copy: zip the folder without those four, **or** put it on GitHub (private) and
use `git clone` on the other computer. The file `.gitignore` already leaves those four out.

**Step 3. Install the parts.** Open a terminal **inside the project folder**. In File Explorer,
open the folder, click the address bar, type `cmd` and press Enter. Then run:

```
npm install
```

This needs the internet and takes a few minutes the first time (it downloads Electron too).

**Step 4. Start it.**

```
npm start
```

`npm start` builds the app and opens it. Next time, you only need Step 4.

> **Changing the code?** Use `npm run dev` instead. The window updates when you save.
> Only the screens update that way. After a change in `electron/` or in any `desktop/` folder,
> press Ctrl + C and start it again.

### What is NOT copied (and what to expect on the new computer)

- **Your data.** Routines, notes, shortcuts and settings live in `%APPDATA%\pc-control-center`
  on each computer. A new computer starts fresh. To move them, copy that folder too, while the
  app is closed.
- **Theme and accent colour** are also per computer. Set them again in Settings → This app.
- **The natural voice** (Whisper + Piper, 155 MB) is downloaded **on each computer**: Jarvis page
  → the sliders button → **Natural voice** → **Download**. Until then Jarvis uses the voice that
  comes with Windows.
- **Ollama** (the smarter brain) is optional and installed separately on each computer. See below.
- **Chrome profiles** are read from the Chrome on that computer.

### If something goes wrong on the new computer

| What you see | What to do |
|---|---|
| `'npm' is not recognized` | Node.js is not installed, or the terminal was open during the install. Install it, then close and open the terminal again. |
| `running scripts is disabled on this system` (PowerShell) | Use **Command Prompt** (`cmd`) instead, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once. |
| `npm install` stops with a network error | Check the internet, then run `npm install` again. It continues where it stopped. |
| A white window or nothing opens | Run `npm run build` and look at the last lines for an error. |
| `npm run dev` says port 4851 is busy | Another copy is running. Close it (Task Manager → *Electron*) and try again. |
| "Failed to load SWC binary" | Already handled: the project falls back to a slower compiler by itself. |
| Windows blocks the installer or the app | See *Warnings on other PCs* below. |

---

## Start it (on this computer)

```
cd path\to\PC Control Center
npm start
```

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
- **Smart App Control.** A PC with Smart App Control **on** refuses to start any new,
  unsigned program, including the installer and the installed app. Signing is the fix. Turning
  Smart App Control off also works, but Windows cannot turn it back on later. Running the code
  with `npm start` (Way 2 above) usually still works on such a PC.
- `npm run dist:nsis` makes a single-click `.exe` installer instead. It needs a PC with Smart
  App Control off, because it has to run the program it just built.

## Talk to Jarvis

1. Open the **Jarvis** page and press the big round microphone button (or **Ctrl + Alt + J**).
2. Wait for **Listening**.
3. Say **"Jarvis"** and then the command.

| Say | What happens |
|---|---|
| "Jarvis, system status" | Speaks CPU, memory, disk and battery |
| "Jarvis, open Notepad / Chrome / downloads / YouTube" | Opens it |
| "Jarvis, open Chrome with my Work profile" | Opens Chrome in that profile (say "new window" for a new one) |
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

### Small Jarvis, on top of any program

Press **Ctrl + Alt + K** anywhere in Windows. A little box opens in the corner, on top of what you
are doing. Type or press its microphone, and answer Yes / Cancel right there. Drag it by its top
edge. **Esc** or **Ctrl + Alt + K** closes it. It is the same conversation as in the full app, and
the app has to be running (minimised or by the clock is fine).

### Voice settings

The **sliders button** at the top right of the Jarvis page opens a small panel. Click anywhere
outside it, or press Esc, to close it.

- **Respond to:** only sentences that start with "Jarvis", or everything. *Everything* acts on
  every sentence, so use it only in a quiet room.
- **Spoken replies**, **Voice** and **Speed**.
- **Natural voice:** a one-time download (155 MB). Whisper understands you much better, and
  Piper speaks like a person (a British voice). After the download it works offline. If Windows
  blocks these programs on a PC, Jarvis says so and uses the Windows voice again.
- **Clear chat:** removes the conversation and goes back to the start screen.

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
| **Settings → This app** | **Appearance** (light / dark and the accent colour), ask-first, start with Windows, keep running by the clock, spoken warnings |

Timers and "later" actions only run while the app is running. Turn on
**Keep running when I close the window** so they are not lost when you close it.

## Change the colours

Settings → **This app** → **Appearance**:

- **Theme:** Light or Dark. (The first time, it starts with what Windows uses.)
- **Accent colour:** Green (the original), Teal, Blue, Violet, Rose, Orange or Graphite.
  It changes the buttons, switches, highlights, charts and the logo inside the app. The choice
  is remembered, and it shows from the very first moment the app opens.

The app icon in the taskbar and the Start Menu stays green.

## Around the app

- **Ctrl + K** searches pages, apps and actions, or hands a sentence to Jarvis.
- The **bell** at the top keeps your timers, reminders and battery / memory warnings. A number shows how many are new. Click one to open its page.
- A **first-time guide** shows three short screens once. See it again in Settings → This app → Help.
- The moon / sun button at the top switches between light and dark with one click.
- **Ctrl + B**, or the round button on the line next to the sidebar, collapses or expands the sidebar.
- **Apps** and **Programs** show cards or a list; switch at the top right.
- The bottom of the sidebar shows processor and memory use.

## Optional: a smarter brain with Ollama

Without Ollama, Jarvis understands the commands above. With it, Jarvis **understands first and
learns from you**, and you can also chat and phrase things any way you like.

1. Install from https://ollama.com/download
2. Run `ollama pull llama3.2`
3. Close Sentra Desktop completely and open it again.

The app notices it by itself and loads the model in the background a few seconds after it starts,
so the first answer is not slow. On a PC with little memory and no graphics card, answers take
a few seconds. `llama3.2` (about 2 GB) is a good size for a laptop with 16 GB of memory.

### How it understands and learns

Settings → **This app** → **Understanding**:

- **Understand with AI first** (on): the local AI reads what you say and picks a task. Plain
  questions about the PC ("what time is it", "battery?") and "stop talking" are answered at once.
  If the AI is off, or only talks and does nothing, the fixed voice rules do the task. Turn this off
  and the rules go first, like before.
- **Learn from my answers** (on): every **Yes** you press teaches Jarvis what your words mean.
  Every **Cancel** teaches it what you do not want. The next time you say something similar, the
  AI sees your earlier answers. A sentence you said Yes to twice is done at once, without waiting for the AI.
- **What Jarvis learned** lists everything it remembers. Remove one thing (with Undo) or **Forget everything**.

Safety stays the same: the AI can only choose from the fixed list of tasks, Jarvis still asks
Yes / Cancel first, and shutting down, restarting, scheduling and closing programs are never learned.
What it learns is saved in a file on this computer only (`learned.json` in the app data folder).

## If something doesn't work

- **No spoken replies:** unmute the speakers (the Jarvis page shows a button).
- **Microphone won't start:** Windows Settings → Privacy & security → Microphone →
  turn on "Let desktop apps access your microphone".
- **Mishears you:** download the **Natural voice** (see above), then speak clearly, close to the
  laptop. The voice that comes with Windows is English only and less accurate.
- **A change in the code does nothing:** after a change in `electron/` or any `desktop/` folder,
  stop the app and start it again.

## Where things are

The project is **module based**: one folder per feature.

```
electron/                 starts the app
  main.js                 plugs in the modules
  window.js               the window and popups
  mini.js                 the small Jarvis box (its page is src/app/mini)
  preload.js              the safe bridge to the screens
src/
  app/                    the Next.js page and layout
  modules/
    assistant/            Jarvis: voice, sentences, actions, Ollama, natural voice
    dashboard/            processor, memory, disk, battery
    controls/             power, volume, brightness, media
    apps/                 apps, folders, websites, search, Chrome profiles, your own shortcuts
    routines/             work mode and other routines
    files/                finding files by name
    cleanup/              temporary files and Recycle Bin
    settings/             appearance, start with Windows, spoken warnings
    system/               Windows settings: Wi-Fi, look, power, startup apps
    programs/             running programs
    notes/                notes
    notifications/        the bell in the top bar
    guide/                the first-time guide
    timers/               timers, reminders, shut down later
    screenshot/           screenshots and their gallery
    palette/              the Ctrl + K search box
  shared/                 sidebar, theme, accent colours, design system, small helpers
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

**To add an accent colour:** add a block to `src/shared/styles/base.css` (copy one of the
`:root[data-accent="..."]` blocks) and a line to `src/shared/accents.js`. `npm test` checks that
the new colour is easy enough to read in light and dark mode.

Run the tests with `npm test`.

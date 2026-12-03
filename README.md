# FocusForge

**Pomodoro timer · GTD task planner · Kanban board · parallel progress timeline · always-on-top Today widget**

FocusForge is a free, open-source, offline-first app for planning work and doing it in focused intervals. It runs on the **desktop (Windows, macOS, Linux)**, as a **Chrome extension** and as an **installable web app for any browser, phone or PC**, and they all stay in sync through your Google account. It covers everything a typical Pomodoro + task-planner app does, plus these extras:

- **Parallel progress chart.** Every project, and every task inside it, is drawn as a bar on a shared timeline. The filled part of each bar shows how far along it is, so you can see at a glance which streams of work are ahead, behind or overdue.
- **Today widget.** A slim bar pinned to the top of your screen. It shows the running timer, and its dropdown lists today's tasks with a ▶ Pomodoro button next to each one. You don't need to open the full app.
- **Chrome extension.** The same widget sits in your browser toolbar, and the whole app opens in a tab.
- **Google account sync.** Everything is kept in one small file in your Google account (Drive's hidden app-data folder). Edits sync in 5-minute windows, only when something changed. Pending edits are also pushed when you close the app or sign out, and edits left over from a crash are pushed on the next start.

![Tasks](docs/screenshots/tasks.png)

| Parallel progress | Today widget |
|---|---|
| ![Progress](docs/screenshots/progress.png) | ![Widget](docs/screenshots/widget.png) |

| Chrome toolbar widget |
|---|
| ![Extension popup](docs/screenshots/extension-popup.png) |

| Kanban | Report | Timer |
|---|---|---|
| ![Kanban](docs/screenshots/kanban.png) | ![Report](docs/screenshots/report.png) | ![Timer](docs/screenshots/timer.png) |

---

## Features

| Area | What you get |
|---|---|
| **Pomodoro timer** | Focus, short-break and long-break intervals you can set yourself. A long break comes after every *N* focus intervals. Breaks and focus can start automatically. Restart, skip and stop controls. Cycle dots. A desktop notification and a synthesized chime when an interval ends. The timer keeps going while every window is hidden. |
| **Tasks (GTD)** | Inbox, Today, Upcoming (grouped by day), All, Someday/Maybe and Logbook lists. Projects, sub-tasks, tags, GTD contexts (`@computer`), priority, a "do on" date, start date, deadline, Pomodoro estimate and notes. Search covers titles, notes, tags and contexts. |
| **Quick add** | Type `Write report @computer #work !2 ~3` to set the context, tag, priority and Pomodoro estimate in one line. |
| **Kanban board** | Columns: To Do → Next Action → Doing → Done. Drag and drop between and within columns. Available for any list, project, tag or context. |
| **Progress** | Parallel **Timeline** (Gantt-style, zoom by days, weeks or months, with a today line and overdue markers), **Side by side** progress bars, and a **Table** view. Hover any bar for its details; click it to open the task. |
| **Report** | Focused time, Pomodoros, tasks completed, average per active day and current streak. Focus minutes per day, time by task, time by project, and completed intervals by hour of day. Ranges: today, 7, 30 or 90 days, or all time. |
| **Sounds** | A 10-channel ambient mixer: rain, thunderstorm, wind, waves, stream, fireplace, birds, and white, pink and brown noise. Each sound is generated live (no audio files) and has its own volume. You can set it to play only during focus intervals. |
| **Achievements** | Streaks, lifetime totals and 11 badges. This is a local, private stand-in for an online leaderboard. |
| **Today widget** | Always on top, can be dragged anywhere, and remembers its position. Choose top centre, left or right, and set its opacity. Global shortcut `Ctrl+Alt+F`. |
| **System** | Tray icon with quick controls. Global start/pause shortcut `Ctrl+Alt+P`. Close to tray, launch at login, and light, dark or system theme. |
| **Your data** | Stored locally as one JSON file. Export a JSON backup (and restore it), tasks as CSV, or dated tasks as an iCalendar `.ics` file for Outlook, Google or Apple Calendar. |
| **Google account sync** | Desktop and Chrome extension share one compact file in your Google Drive app-data folder. Sync runs every 5 minutes only if something changed, flushes on quit and sign-out, recovers after crashes, and merges per item with deletions tracked. Setup: [docs/GOOGLE_SYNC_SETUP.md](docs/GOOGLE_SYNC_SETUP.md). |
| **Chrome extension** | The toolbar popup is the Today widget, and the full app opens in a tab. The timer runs in the background with notifications. Shortcut `Alt+Shift+F`. |
| **Integrations** | A pluggable sync provider interface. Calendar export works today. Google Tasks and Microsoft To Do are scaffolded (see [docs/SYNC.md](docs/SYNC.md)). |

For a feature-by-feature comparison with the app this project was modelled on, see [docs/FEATURES.md](docs/FEATURES.md).

## Use it in any browser (phone or PC)

FocusForge also runs as an installable **web app**, published automatically to GitHub Pages. Open it in any browser and choose *Install* / *Add to Home screen*. It works offline and syncs with the same Google account. See [docs/WEB_APP.md](docs/WEB_APP.md).

## Install (Windows)

Download **`FocusForge-Setup-<version>.exe`** and double-click it. The installer takes about three clicks, then FocusForge opens with a **setup wizard**. The wizard covers your work rhythm, optional Google sync and the optional Chrome extension: you pick downloaded files instead of typing, and every Google error comes with a one-click fix. All of it can be changed later in Settings. See [docs/INSTALL.md](docs/INSTALL.md).

## Getting started (development)

Requirements: **Node.js 20+** and npm.

```bash
npm install
npm run dev          # start with hot reload
```

Other scripts:

| Command | Purpose |
|---|---|
| `npm run demo` | Build and run with a throw-away profile pre-filled with sample data |
| `npm test` | Unit tests (Vitest) for the timer engine, reducer, lists, progress model, stats, exporters and migrations |
| `npm run typecheck` | TypeScript, strict mode, for main, preload and renderer |
| `npm run lint` | ESLint |
| `npm run smoke` | Build, launch the real app, screenshot every view to `smoke-output/`, and fail on any renderer error |
| `npm run dist` | Build the Windows installer `dist/FocusForge-Setup-<version>.exe`, with the Chrome extension bundled |
| `npm run dist:nosign` | Same, but skips the exe resource-editing step. Use this if `dist` fails with *"Cannot create symbolic link"*, which happens on Windows without Developer Mode or admin rights. |
| `npm run icons` | Regenerate `resources/icon.png` |
| `npm run build:extension` | Build the Chrome extension into `dist-extension/`, then load it unpacked in `chrome://extensions` |
| `npm run zip:extension` | Build and zip the extension (`focusforge-extension.zip`) |

### Chrome extension and Google sync

1. Follow [docs/GOOGLE_SYNC_SETUP.md](docs/GOOGLE_SYNC_SETUP.md) once: create a Google Cloud project and two OAuth clients.
2. Run `npm run build:extension`. In `chrome://extensions`, turn on Developer mode, click **Load unpacked**, and choose `dist-extension`.
3. Sign in under **Settings → Google account sync** in both the desktop app and the extension.

The extension works without Google too: your data is then stored only in that browser.

You can also load sample data from inside the app: **Settings → Your data → Load sample data**.

### Keyboard

| Shortcut | Action |
|---|---|
| `Ctrl+Alt+F` | Show / hide the Today widget (global) |
| `Ctrl+Alt+P` | Start / pause the timer (global) |
| `Enter` in quick add | Create the task |
| `Esc` | Close the task detail panel |

You can change the global shortcuts in Settings.

## Architecture in one picture

```
┌────────────────────────── main process ──────────────────────────┐
│  DataStore ──(reduce(action))──▶ AppData ──▶ JsonFileRepository  │
│      ▲                              │                             │
│      │ dispatch            'changed'│ broadcast                   │
│  TimerService (pure engine + ticker) ──▶ notifications, tray      │
└──────┼──────────────────────────────┼─────────────────────────────┘
       │ IPC (typed, preload bridge)  │
┌──────┴──────────┐            ┌──────┴──────────┐
│  Main window    │            │  Today widget   │
│  React + Zustand│            │  React + Zustand│
└─────────────────┘            └─────────────────┘
```

- **`src/shared`** holds pure, framework-free TypeScript: the domain types, the action reducer, the timer state machine, the GTD selectors, the progress model, stats and exporters. It is fully unit-tested and is the place to add business logic.
- **`src/main`** is the Electron main process. It owns the single source of truth (data and timer), persistence, windows, the tray, shortcuts and sync providers.
- **`src/preload`** exposes a typed, minimal `window.api` with context isolation on.
- **`src/renderer`** holds two React entry points: the full app (`index.html`) and the widget (`widget.html`).
- **`src/extension`** contains the Chrome extension. A service worker plays the main process's role (same `AppStore`, `TimerController` and `SyncEngine`). A `window.api` built on `chrome.runtime` ports lets the unchanged React app run in a tab and in the popup.

Details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). How to add features is in [docs/EXTENDING.md](docs/EXTENDING.md).

## Data location

| OS | Path |
|---|---|
| Windows | `%APPDATA%\FocusForge\focusforge-data.json` |
| macOS | `~/Library/Application Support/FocusForge/focusforge-data.json` |
| Linux | `~/.config/FocusForge/focusforge-data.json` |

Writes are atomic: the app writes a temp file and then renames it. If the file can't be read, it is backed up next to the original and never silently overwritten.

## Licence

MIT. See [LICENSE](LICENSE).

"Pomodoro" is a registered trademark of Francesco Cirillo. This project is not affiliated with him, or with any other Pomodoro app.

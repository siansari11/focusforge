# Architecture

## Goals

1. **One source of truth.** The main window, the widget and the tray must never disagree about the timer or the tasks.
2. **Pure core.** Business rules live in plain TypeScript that tests can run without Electron.
3. **Swappable edges.** Storage, sync providers, sounds and the palette can each be replaced without touching the core.

## Layers

```
src/
├─ shared/            Pure TS — no Electron, no React, no Node APIs
│  ├─ types.ts        Domain model (Task, Project, Tag, FocusSession, Settings, TimerState)
│  ├─ defaults.ts     Defaults + factories (makeTask …) + SCHEMA_VERSION
│  ├─ migrations.ts   migrate(unknown) → AppData   (also validates imports)
│  ├─ actions.ts      Action union + reduce(data, action, ctx)
│  ├─ timer/engine.ts Pomodoro state machine: applyCommand / tick
│  ├─ selectors.ts    GTD lists, search, board scopes, counts
│  ├─ progress.ts     Task/project progress + timeline spans (parallel chart)
│  ├─ stats.ts        Report & achievements aggregations
│  ├─ quickAdd.ts     "@ctx #tag !prio ~est" parser
│  ├─ exporters.ts    JSON / CSV / iCalendar
│  ├─ demo.ts         Deterministic sample workspace
│  ├─ dates.ts        Local-time YYYY-MM-DD helpers
│  └─ ipc.ts          Channel names + the FocusForgeApi contract
├─ main/              Electron main process
│  ├─ index.ts        Bootstrap: store, timer, windows, tray, shortcuts, settings
│  ├─ store.ts        DataStore (reduce + debounce-save + emit) and Repository interface
│  ├─ timerService.ts Real-time driver for the engine; logs sessions
│  ├─ windows.ts      Main window, widget window, positioning
│  ├─ tray.ts         Tray icon & menu
│  ├─ ipcHandlers.ts  Thin IPC → store/timer/window adapters
│  ├─ sync/           SyncProvider interface + providers
│  └─ smoke.ts        --smoke screenshot test
├─ preload/index.ts   contextBridge → window.api (typed by FocusForgeApi)
└─ renderer/
   ├─ index.html, widget.html
   └─ src/
      ├─ state/store.ts  Zustand mirror of main-process state
      ├─ lib/            router (hash), hooks, palette
      ├─ audio/          Procedural ambient mixer, chime
      ├─ components/     Sidebar, TaskRow, KanbanBoard, TaskDetail, QuickAdd, Icon, TimerRing
      ├─ views/          Tasks, Timer, Progress, Report, Sounds, Achievements, Settings
      └─ widget/         The Today widget
```

## Data flow

1. A component calls `dispatch({ type: 'task/add', task: {...} })`.
2. The preload sends it over `data:dispatch`.
3. `DataStore.dispatch` runs the pure `reduce` with a real clock and UUID generator, stores the result, schedules a debounced atomic save, and emits `changed`.
4. `main/index.ts` broadcasts the new snapshot on `data:changed` to every window.
5. Each window's Zustand store replaces `data`, and React re-renders.

The timer works the same way. `timer:command` goes to `TimerService.command`, which uses `applyCommand`. A 250 ms ticker calls `tick` and broadcasts `timer:changed` once per visible second. When an interval finishes it also records a `FocusSession` and emits `timer:phase-completed`. That event triggers the chime in the widget renderer and a notification in the main process.

Snapshots are small (a few hundred KB even after years of use), so whole-state broadcasts keep the renderers simple. If that ever becomes a bottleneck, `DataStore` is the only place that would need to switch to patches.

## Timer engine

- Pure functions; `now` is always passed in.
- While running, the engine stores an absolute `endsAt`, so a late tick (sleep, a busy loop) never causes drift. The next phase is anchored to when the previous one *should* have ended.
- `cycleCount` tracks focus intervals since the last long break.
- Abandoned focus time of 60 s or more (stop, reset, skip, switching task) is logged as an incomplete session. It counts towards minutes but not towards Pomodoros.

## Progress model (parallel chart)

See the header comment in `shared/progress.ts`. In short:

- **Task progress:** done → 1. Otherwise the share of sub-tasks done. Otherwise completed ÷ estimated Pomodoros, capped at 95 % until the task is ticked off. Otherwise 0.5 while it is in Doing, or 0.
- **Project progress:** the estimate-weighted mean of its top-level tasks.
- **Span:** start = `startDate` → `plannedFor` → created day. End = `dueDate` → completed day → an estimate-based fallback.

## Cloud sync (Google account)

```
 desktop main process                         Chrome extension service worker
 ┌───────────────────────────┐                ┌───────────────────────────┐
 │ AppStore ─ local edit ─▶ markDirty()       │ AppStore ─ local edit ─▶ markDirty()
 │ SyncEngine ◀─ 5-min timer │                │ SyncEngine ◀─ chrome.alarm (5 min)
 │ GoogleAuth (loopback+PKCE)│                │ chrome.identity.getAuthToken
 └─────────────┬─────────────┘                └─────────────┬─────────────┘
               │        pull → merge → push                 │
               ▼                                            ▼
        Google Drive  appDataFolder / focusforge-data.json  (compact JSON)
```

- `shared/sync/engine.ts` is platform-neutral. Both hosts run the same class, injecting storage for its bookkeeping and a `RemoteStore`.
- **Dirty flag.** Every local edit sets `dirty` and persists it immediately: `sync-state.json` on desktop, `chrome.storage` in the browser. That is how edits left by a crash are found on the next start (`recover()`).
- **Sync window.** `syncIfDirty()` runs every 5 minutes and is a no-op when nothing changed. The Drive file `version` is remembered, so an unchanged cloud file is never downloaded again.
- **Flush.** Desktop `before-quit` delays exit up to 8 s. The extension flushes when its last page disconnects. Sign-out always flushes first.
- **Merge** (`shared/sync/merge.ts`). Newest `updatedAt` wins per task, project and tag, with deterministic tie-breaking. Tombstones record deletions and are pruned after 120 days. Sessions are unioned. Device-local settings are never overwritten. References are repaired after merging.
- **Schema.** v2 added `updatedAt` on projects and tags, `tombstones`, and `settingsUpdatedAt`. Older files migrate automatically.

## Chrome extension

`src/extension/` reuses the whole React renderer:

| Piece | Role |
|---|---|
| `background.ts` | Service worker. Owns `AppStore`, `TimerController` and `SyncEngine`, and persists them in `chrome.storage.local`. A `chrome.alarms` alarm marks each interval end, and another opens the sync window. |
| `protocol.ts` | Typed request/response and broadcast messages over a `chrome.runtime` Port (the browser's IPC). |
| `clientApi.ts` | Implements `FocusForgeApi` for pages, so `window.api` works exactly as it does on desktop. Exports and imports go through browser downloads and a file picker. |
| `app.html` / `popup.html` | The full app in a tab, and the Today widget as the toolbar popup. |
| `vite.extension.config.ts` | Builds everything to `dist-extension/` and generates `manifest.json` (MV3) with the fixed `key` and your OAuth client id. |

## Persistence

`JsonFileRepository` writes `focusforge-data.json` in Electron's `userData` folder, via a temp file and an atomic rename. An unreadable file is copied to `*.corrupt-<timestamp>` before the app starts fresh. To use a different backend, implement `Repository { load(); save(data) }` and pass it to `new DataStore(...)` in `main/index.ts`.

## Security

- `contextIsolation: true` and `nodeIntegration: false`. The renderer only sees `window.api`.
- A strict Content-Security-Policy in both HTML entries.
- External links open in the system browser, and in-app navigation away from the bundle is blocked.

## Testing

- `npm test`: Vitest covers everything in `src/shared`.
- `npm run smoke`: launches the real built app with demo data, visits every route, screenshots each one, and exits non-zero on any renderer console error. CI runs this too.

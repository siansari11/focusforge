# Changelog

## 1.2.0 — 2026-12-02

- **Windows installer** (`FocusForge-Setup-1.2.0.exe`): short assisted install, no admin rights, shortcuts, launches when finished, Chrome extension bundled
- **First-run setup wizard**: work rhythm presets, widget and autostart, optional Google sync and Chrome extension
  - Google client imported from the downloaded JSON or the clipboard instead of typed
  - Deep links to the exact Google Cloud pages for your project
  - Plain-language diagnosis of Google errors, each with a one-click fix
- Chrome extension prepared by the desktop app (client id written into the manifest), so no rebuild is needed
- All connections can be edited later in Settings, and the wizard can be re-run
- Start with Windows is now on by default

## 1.1.0 — 2026-12-02

- **Chrome extension**: the Today widget in the toolbar, the full app in a tab, and a background timer with notifications
- **Google account sync**: desktop and browser share one compact file in the Google Drive app-data folder
  - 5-minute sync windows that upload only when something changed
  - Flush on quit and sign-out, plus recovery of unsynced edits after a crash or forced close
  - Per-item merge with tracked deletions; device-specific settings stay local
- Sync status badge in the top bar, and a sync section in Settings
- Shared `AppStore` and `TimerController` (one implementation for desktop and browser)
- Data schema v2 (`updatedAt` on projects and tags, tombstones), migrated automatically

## 1.0.0 — 2026-12-02

First release.

- Pomodoro timer (focus / short / long break, auto-start, notifications, chime)
- GTD task planner: Inbox, Today, Upcoming, All, Someday, Logbook, projects, sub-tasks, tags, contexts, priorities, dates, estimates
- List and Kanban views with drag & drop
- Parallel progress chart: timeline, side-by-side and table modes
- Always-on-top Today widget with per-task Pomodoro buttons
- Report: focus per day, by task, by project, by hour
- Procedural ambient sound mixer (10 sounds)
- Local achievements & streaks
- JSON backup/restore, CSV and iCalendar export
- Tray, global shortcuts, dark mode, launch at login

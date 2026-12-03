# Feature parity

FocusForge was built as a free replacement for *Focus Commit: Pomodoro Timer & Task Planner* (Microsoft Store). This table lists every feature from that app's Store listing and screenshots, and how FocusForge covers it.

| Original feature | FocusForge | Where |
|---|---|---|
| Pomodoro / focus timer | ✅ Focus, short break and long break | Timer tab, widget, tray |
| Long break after every 4 intervals | ✅ Configurable *N* | Settings → Pomodoro timer |
| Customisable interval lengths | ✅ | Settings → Pomodoro timer |
| Study timer | ✅ The same timer, with a daily goal | Timer, "Completed x / goal intervals" |
| Timer tied to a task ("You are doing …") | ✅ Pick the task in the Timer view, or press ▶ on any task | Timer, task rows, Kanban cards, widget |
| Restart / play-pause / stop controls | ✅ Plus skip | Timer |
| Sound toggle on the timer | ✅ Chime on/off and volume, plus OS notifications | Settings → Alerts |
| Task management | ✅ | Tasks tab |
| Sub-tasks | ✅ Nested and collapsible, with progress counts | Task rows, detail panel |
| Due dates (red when overdue) | ✅ | Task rows, Kanban, Progress |
| Projects in the sidebar, "Add project" | ✅ With colour, start/due dates, archive, rename and delete | Sidebar, project header |
| Tags | ✅ Create inline (`#tag`) or in the detail panel, and filter by tag | Sidebar, detail panel, Settings |
| Search | ✅ Titles, notes, tags and contexts | Sidebar |
| Today / Upcoming / All / Someday / Logbook | ✅ Plus Inbox | Sidebar |
| GTD: context, priority, deadline | ✅ `@context`, `!priority`, deadline, Someday/Maybe | Detail panel, quick add |
| List view / Kanban view toggle | ✅ For every list, project, tag and context | Tasks header |
| Kanban: To Do / Next Action / Doing / Done | ✅ Drag and drop, plus Waiting, Blocked, In Review and Cancelled | Kanban |
| "Completed: x / y intervals" for today | ✅ | Tasks header, widget |
| Report: distribution by task (minutes) | ✅ Ranked bars with % share | Report |
| Report: distribution by task (intervals) | ✅ Pomodoro counts shown per task | Report (hover), Progress table |
| Report: task time intervals by hour of day | ✅ | Report |
| Report: by project | ✅ | Report |
| White noise / curated sounds | ✅ 10 procedural sounds, mixable | Sounds |
| Leaderboard | ↔️ Replaced with **local achievements and streaks**, because an online leaderboard needs a server and an account | Achievements |
| Cloud sync between devices (premium) | ✅ **Google account sync**: one file in your Google Drive app-data folder, shared by the desktop app and the Chrome extension | Settings → Google account sync |
| Use in a browser | ✅ **Chrome extension**: toolbar widget and full app in a tab | `npm run build:extension` |
| Sync with Google Tasks / Microsoft To Do (premium) | 🧩 Provider interface plus stubs. Needs your own OAuth client id; see [SYNC.md](SYNC.md) | Settings → Sync |
| Calendar synchronisation (premium) | ✅ One-way: export dated tasks to `.ics` | Settings → Your data / Sync |
| Sign in / cloud account | ✅ Optional: sign in with Google. Without it everything stays local | Settings → Google account sync |
| "Boost Productivity" / Premium / Feedback pages | ➖ Store and promotion pages, not app features | — |

## Beyond the original

| New | Description |
|---|---|
| **Parallel progress chart** | Gantt-style timeline with all projects and tasks in parallel. Progress fill, today line, overdue markers, zoom by days, weeks or months, plus *Side by side* and *Table* modes. |
| **Today widget** | Always-on-top bar at the top of the screen. Shows the live timer, and its dropdown lists today's tasks, each with its own ▶ Pomodoro button. Quick add, complete and drag-to-move. |
| Global shortcuts and tray | Toggle the widget and start/pause the timer from anywhere. |
| Quick-add syntax | `@context #tag !priority ~estimate` |
| Pomodoro estimates | Track completed / estimated per task; feeds into progress. |
| Inbox | GTD capture list for unprocessed tasks. |
| Exports | JSON backup and restore, CSV, iCalendar. |
| Dark mode | Light, dark or system. |
| Open source and offline | No account, no telemetry. |
| **Workflow statuses** | Waiting, Blocked, In Review and Cancelled, with a "waiting on / blocked by" note and a *Waiting & blocked* list. |
| **Reminders and follow-ups** | Per-task reminder with quick picks and a *Reminders* list. Waiting tasks get a follow-up date. Notifications on desktop, in the extension and in the web app, plus one-tap *Add to Google Calendar* / `.ics`. |
| **Topics** | Mark any task as a topic. Sub-tasks at any level open in their own panel and show as their own cards. Topics tab: what's on today per topic. |
| **Jira-style boards** | Group by topic or project, as swimlanes × status columns or one column per topic/project. |
| **Weekly summary** | Week tab: written recap, focus per day, time by project, open work by status, finished, waiting and blocked tasks, compared with the week before. |
| **Web app** | Installable on phone and PC (GitHub Pages), with a privacy note and a choice of storage. See [WEB_APP.md](WEB_APP.md). |

| **German / English** | Switch the whole app (and reminder notifications) in Settings or on the welcome screen. |
| **Help for beginners** | Friendly hover tips, a 9-step guided tour, and a searchable *How to* tab with short stories, numbered steps, examples and *Show me* pointers, in English and German. |

Where each feature lives in the code, and how to change or remove it: [FEATURE_MAP.md](FEATURE_MAP.md).


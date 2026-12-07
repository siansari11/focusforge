# Feature map

Each optional feature lives in its own files:

- `src/shared/features/<name>.ts`: logic (pure functions, unit-tested in `tests/features.test.ts`)
- `src/renderer/src/features/<name>/`: screens
- `src/renderer/src/features/features.css`: styles, one labelled block per feature

The few places where a feature plugs into core code carry a comment saying `feature: <name>`. To find every place a feature touches, run:

```
grep -rn "feature: reminders" src
```

To **remove** a feature, delete its files and those marked lines. To **change** one, start from its files below.

| Feature | Logic | Screens | Hook points (`feature: …`) |
|---|---|---|---|
| **Workflow statuses**: Waiting, Blocked, In Review, Cancelled | `TASK_STATUSES`, `CLOSED_STATUSES`, `BOARD_STATUSES` in `src/shared/types.ts`; `isClosed` in `selectors.ts` | `features/statuses/StatusNoteField.tsx` (note + follow-up, `StatusPill`) | `TaskDetail.tsx`, `TaskRow.tsx`, `KanbanBoard.tsx`, Sidebar "Waiting & blocked", `QuickAdd.tsx` |
| **Reminders & follow-ups** | `src/shared/features/reminders.ts` | `features/reminders/ReminderField.tsx` | `actions.ts` (re-arm), `selectors.ts` (Reminders list), desktop `src/main/index.ts`, extension `background.ts`, web `src/web/webApi.ts`, Sidebar "Reminders" |
| **Topics & independent sub-tasks** | `src/shared/features/topics.ts` | `features/topics/` (`TopicToggle`, `TopicNav`, `TopicsView` = Topics tab) | `TaskDetail.tsx` (sub-tasks open in their own panel at any level), `selectors.ts` (`topic` list), `router.ts`, `App.tsx`, Sidebar |
| **Board views**: group by topic/project, lanes or columns, sub-tasks as cards | `groupTasks`, `withSubtasks` in `topics.ts` | `features/board/BoardView.tsx`, `prefs.ts` | `TasksView.tsx` (renders `BoardView`), `KanbanBoard.tsx` (`statuses`, `extra`, `accept` props) |
| **Collapsible board**: fold cards, status columns, lanes, topic/project columns | `src/renderer/src/features/board/collapse.ts` (per-device state) | `CollapseToggle` in `KanbanBoard.tsx`; toolbar buttons in `BoardView.tsx` | styles in `features.css` ("collapsible board") |
| **Priority labels & sorting** | `src/shared/features/sorting.ts` | `features/priority/PriorityPill.tsx`; "Sort by" in `TasksView.tsx` (applies to list and board columns) | `TaskRow.tsx`, `KanbanBoard.tsx` (`sortBy` prop) |
| **Private projects** | `Project.private`, `Settings.privacyMinutes` | `features/privacy/privacy.tsx` (`PrivacyGuard`, `useMaskedTitle`) | Project header button in `TasksView.tsx`, Settings → Privacy, `App.tsx` |
| **Board layout**: group by tag, column width (fit/custom), fixed-size cards with More/Less | `groupTasks(…, 'tag')` in `topics.ts` | `BoardView.tsx`, `KanbanBoard.tsx` | styles in `features.css` |
| **Topics** (labels like tags: `data.topics`, `Task.topicId`) | `topicOf` / `tasksInTopic` in `topics.ts`; actions `topic/add`, `topic/update`, `topic/delete`; merged in `sync/merge.ts`; old topic *tasks* are converted in `migrations.ts` | `TopicToggle.tsx` (picker), `TopicNav.tsx` (collapsible side list), `TopicsView.tsx` (rename/colour/delete) | `TaskDetail.tsx`, `TaskRow.tsx` |
| **Weekly summary** | `src/shared/features/weeklySummary.ts` | `features/summary/WeeklySummaryView.tsx` (Week tab) | `App.tsx`, `router.ts`; reuses chart helpers exported from `views/ReportView.tsx` |
| **Language** (English / German) | `src/renderer/src/features/i18n/` – `tr('English text')`, German in `de.ts` | Settings → Language, welcome screen switch | Every screen calls `tr()`; `App.tsx` re-mounts on change; `setDateLocale` in `src/shared/dates.ts`; reminder notifications in `reminders.ts` |
| **Help**: hover tips, guided tour, How-to tab | `src/renderer/src/features/help/` (`tips.ts`, `tour.ts`, `guides.en.ts` / `guides.de.ts`, German UI text in `help.de.ts`) | `Tips.tsx`, `Spotlight.tsx`, `HowToView.tsx` | `App.tsx` (tab, layers, auto-tour); `data-tour="…"` markers on key controls |
| **Microsoft sync** (OneDrive) | `src/shared/sync/onedrive.ts` | Sign-in buttons in `CloudSyncSection.tsx` and `WebWelcome.tsx` | `src/web/microsoftAuth.ts`, `src/web/msal-redirect.html`, provider choice in `src/web/webApi.ts`, `CloudProviderId` in `src/shared/ipc.ts` |
| **Web app** (PWA) | `src/web/webApi.ts` | `views/WebWelcome.tsx` | see `docs/WEB_APP.md` |

## Data fields added to `Task`

| Field | Feature | Default |
|---|---|---|
| `isTopic` | topics | `false` |
| `statusNote` | statuses | `''` |
| `remindAt`, `remindedAt` | reminders | `null` |

Defaults are set in `makeTask` (`src/shared/defaults.ts`), so older data files and older app versions load without a migration.

## Reminders on each platform

| Where | How it reminds you |
|---|---|
| Desktop app | System notification while the app runs (it lives in the tray) |
| Chrome extension | Chrome notification, checked every minute in the background |
| Web app / phone | Notification while the app is open. Missed reminders show the next time you open it. |
| Any device, app closed | **Add to Google Calendar** or **.ics** button in the reminder section. Your calendar app then alerts you. No extra Google permission is needed. |

A reminder fires once. It is stamped `remindedAt`, so other devices don't repeat it after sync. Changing the time arms it again.

## Adding or changing text

- **New English text** in a screen: write it as `tr('Your text')`. Add the German line to `src/renderer/src/features/i18n/de.ts`. Until you do, German users see the English text, so nothing breaks.
- **New How-to guide**: add an entry with the same `id` to both `guides.en.ts` and `guides.de.ts`. "Show me" can point at any element that has a `data-tour="name"` marker.
- **New hover tip**: add `data-tip={tr('…')}` to the element. Plain `title` attributes are shown as tips too.

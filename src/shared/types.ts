/**
 * Domain model for FocusForge.
 *
 * Everything persisted to disk lives in {@link AppData}. The shape is versioned
 * (see `schemaVersion`) and migrated by `migrate()` in `./migrations.ts`, so new
 * fields can be added safely: give them a default in `./defaults.ts` and, if
 * needed, a migration step.
 *
 * Dates are stored as strings:
 *  - `ISODate`     → calendar day, `YYYY-MM-DD` (local time, no zone)
 *  - `ISODateTime` → full timestamp, `new Date().toISOString()`
 */

export type ID = string
export type ISODate = string
export type ISODateTime = string

/**
 * Task statuses. The order here is the board order.
 * `done` and `cancelled` are "closed" (see `CLOSED_STATUSES`): hidden from
 * active lists and shown in the Logbook. Statuses after `doing` were added by
 * the "workflow statuses" feature – see docs/FEATURE_MAP.md.
 */
export const TASK_STATUSES = ['todo', 'next', 'doing', 'waiting', 'blocked', 'review', 'done', 'cancelled'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  next: 'Next Action',
  doing: 'Doing',
  waiting: 'Waiting',
  blocked: 'Blocked',
  review: 'In Review',
  done: 'Done',
  cancelled: 'Cancelled'
}

/** Statuses that end a task. Only `done` counts as completed in stats. */
export const CLOSED_STATUSES: readonly TaskStatus[] = ['done', 'cancelled']

/** Board columns (cancelled tasks are left off the board; find them in the Logbook). */
export const BOARD_STATUSES: readonly TaskStatus[] = TASK_STATUSES.filter((s) => s !== 'cancelled')

/** 0 = none, 1 = low, 2 = medium, 3 = high */
export type Priority = 0 | 1 | 2 | 3

export interface Task {
  id: ID
  title: string
  notes: string
  /** Owning project, or `null` for Inbox tasks. */
  projectId: ID | null
  /** Parent task for sub-tasks (one level deep in the UI, any depth in data). */
  parentId: ID | null
  status: TaskStatus
  priority: Priority
  tagIds: ID[]
  /** GTD context such as `@computer`, `@home`, `@phone`. */
  context: string
  /** Day the user plans to work on it ("Today" list is built from this). */
  plannedFor: ISODate | null
  /** Optional start of the work window – used by the progress timeline. */
  startDate: ISODate | null
  /** Deadline. */
  dueDate: ISODate | null
  /** GTD "Someday / Maybe" bucket – hidden from Today/Upcoming. */
  someday: boolean
  /** How many Pomodoro intervals the user expects this to take. */
  estimatedPomodoros: number
  /** Completed focus intervals logged against this task. */
  completedPomodoros: number
  /** Total focused seconds logged against this task (incl. partial sessions). */
  focusSeconds: number
  completedAt: ISODateTime | null
  /** Feature "topics": the task's topic (sub-tasks inherit their parent's topic when they have none). */
  topicId: ID | null
  /** Feature "workflow statuses": who/what it is waiting on or blocked by. */
  statusNote: string
  /** Feature "reminders": when to remind (also used for follow-ups on Waiting tasks). */
  remindAt: ISODateTime | null
  /** Set once the reminder has been shown, so it fires only once across devices. */
  remindedAt: ISODateTime | null
  createdAt: ISODateTime
  updatedAt: ISODateTime
  /** Sort key inside a list / Kanban column (ascending). */
  order: number
}

export interface Project {
  id: ID
  name: string
  notes: string
  /** Index into the categorical chart palette – stable per project. */
  colorIndex: number
  startDate: ISODate | null
  dueDate: ISODate | null
  archived: boolean
  /** Feature "privacy": hide this project's task titles and notes after a while without activity. */
  private: boolean
  order: number
  createdAt: ISODateTime
  /** Last edit – used to merge changes from other devices (newest wins). */
  updatedAt: ISODateTime
}

export interface Tag {
  id: ID
  name: string
  colorIndex: number
  updatedAt: ISODateTime
}

/**
 * Record of a deleted task/project/tag. Sync needs these so a deletion on one
 * device isn't undone by the copy still present on another. Pruned after a while.
 */
/** Feature "topics": a label like a tag, used to group and sort tasks. Not a task itself. */
export interface Topic {
  id: ID
  name: string
  colorIndex: number
  order: number
  updatedAt: ISODateTime
}

export interface Tombstone {
  id: ID
  deletedAt: ISODateTime
}

export type TimerPhase = 'focus' | 'shortBreak' | 'longBreak'

/** One finished (or abandoned) timer interval – the raw material for reports. */
export interface FocusSession {
  id: ID
  phase: TimerPhase
  taskId: ID | null
  projectId: ID | null
  startedAt: ISODateTime
  endedAt: ISODateTime
  /** Seconds actually spent (pauses excluded). */
  seconds: number
  /** `true` when the interval ran to the end; `false` when stopped early. */
  completed: boolean
}

export type ThemePreference = 'system' | 'light' | 'dark'
export type WidgetAnchor = 'top-center' | 'top-left' | 'top-right' | 'custom'

export interface WidgetSettings {
  enabled: boolean
  alwaysOnTop: boolean
  anchor: WidgetAnchor
  /** Only used when `anchor === 'custom'` (set by dragging the widget). */
  x: number | null
  y: number | null
  opacity: number
}

export interface Settings {
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  /** A long break follows every N focus intervals. */
  longBreakEvery: number
  autoStartBreaks: boolean
  autoStartFocus: boolean
  dailyGoalPomodoros: number
  /** Play a chime when an interval ends. */
  chimeEnabled: boolean
  chimeVolume: number
  /** Show an OS notification when an interval ends. */
  notifications: boolean
  /** Fade ambient sounds in only during focus intervals. */
  ambientOnlyDuringFocus: boolean
  theme: ThemePreference
  closeToTray: boolean
  launchAtLogin: boolean
  widget: WidgetSettings
  shortcuts: {
    toggleWidget: string
    toggleTimer: string
  }
  /** 0 = Sunday, 1 = Monday */
  weekStartsOn: 0 | 1
  /** When the first-run setup wizard was finished/skipped on this computer. */
  setupCompletedAt: ISODateTime | null
  /** Feature "privacy": minutes without activity before private projects are hidden. */
  privacyMinutes: number
  /** Feature "language": app language. */
  language: 'en' | 'de'
  /** Feature "help": when the guided tour was finished/skipped on this device. */
  tourCompletedAt: ISODateTime | null
}

export interface AppData {
  schemaVersion: number
  tasks: Task[]
  projects: Project[]
  tags: Tag[]
  /** Feature "topics". */
  topics: Topic[]
  sessions: FocusSession[]
  settings: Settings
  /** When synced settings last changed (device-local ones excluded). */
  settingsUpdatedAt: ISODateTime
  tombstones: Tombstone[]
}

/**
 * Settings that describe *this computer* (window position, shortcuts …) and
 * therefore never travel through sync.
 */
export const DEVICE_LOCAL_SETTINGS = ['widget', 'shortcuts', 'launchAtLogin', 'closeToTray', 'setupCompletedAt', 'tourCompletedAt'] as const satisfies ReadonlyArray<keyof Settings>

/* ------------------------------------------------------------------------- */
/* Timer                                                                      */
/* ------------------------------------------------------------------------- */

export type TimerStatus = 'idle' | 'running' | 'paused'

export interface TimerState {
  phase: TimerPhase
  status: TimerStatus
  /** Length of the current interval in ms. */
  durationMs: number
  /** Remaining ms – authoritative while paused/idle. */
  remainingMs: number
  /** Epoch ms when the running interval will end (null unless running). */
  endsAt: number | null
  /** Epoch ms when the current interval was first started. */
  startedAt: number | null
  /** Focus intervals completed in the current long-break cycle. */
  cycleCount: number
  taskId: ID | null
}

export interface PhaseCompletedEvent {
  phase: TimerPhase
  taskId: ID | null
  nextPhase: TimerPhase
}

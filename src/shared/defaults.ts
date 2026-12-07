import type { AppData, Settings, Task, Project, Tag, Topic } from './types'

export const SCHEMA_VERSION = 2

export const DEFAULT_SETTINGS: Settings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  autoStartBreaks: true,
  autoStartFocus: false,
  dailyGoalPomodoros: 8,
  chimeEnabled: true,
  chimeVolume: 0.6,
  notifications: true,
  ambientOnlyDuringFocus: false,
  theme: 'system',
  closeToTray: true,
  launchAtLogin: true,
  widget: {
    enabled: true,
    alwaysOnTop: true,
    anchor: 'top-center',
    x: null,
    y: null,
    opacity: 0.97
  },
  shortcuts: {
    toggleWidget: 'CommandOrControl+Alt+F',
    toggleTimer: 'CommandOrControl+Alt+P'
  },
  weekStartsOn: 1,
  setupCompletedAt: null,
  privacyMinutes: 5,
  language: 'en',
  tourCompletedAt: null
}

/** "Never changed" – loses against any real edit when merging. */
export const EPOCH = '1970-01-01T00:00:00.000Z'

export function emptyData(): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    tasks: [],
    projects: [],
    tags: [],
    topics: [],
    sessions: [],
    settings: structuredClone(DEFAULT_SETTINGS),
    settingsUpdatedAt: EPOCH,
    tombstones: []
  }
}

/** Fill in every field of a task so partial input is always valid. */
export function makeTask(partial: Partial<Task> & Pick<Task, 'id' | 'title'>, now: string): Task {
  return {
    notes: '',
    projectId: null,
    parentId: null,
    status: 'todo',
    priority: 0,
    tagIds: [],
    context: '',
    plannedFor: null,
    startDate: null,
    dueDate: null,
    someday: false,
    estimatedPomodoros: 1,
    completedPomodoros: 0,
    focusSeconds: 0,
    completedAt: null,
    topicId: null,
    statusNote: '',
    remindAt: null,
    remindedAt: null,
    createdAt: now,
    updatedAt: now,
    order: Date.parse(now) || 0,
    ...partial
  }
}

export function makeProject(partial: Partial<Project> & Pick<Project, 'id' | 'name'>, now: string): Project {
  return {
    notes: '',
    colorIndex: 0,
    startDate: null,
    dueDate: null,
    archived: false,
    private: false,
    order: Date.parse(now) || 0,
    createdAt: now,
    updatedAt: partial.createdAt ?? now,
    ...partial
  }
}

export function makeTopic(partial: Partial<Topic> & Pick<Topic, 'id' | 'name'>, now: string = EPOCH): Topic {
  return { colorIndex: 0, order: 0, updatedAt: now, ...partial }
}

export function makeTag(partial: Partial<Tag> & Pick<Tag, 'id' | 'name'>, now: string = EPOCH): Tag {
  return { colorIndex: 0, updatedAt: now, ...partial }
}

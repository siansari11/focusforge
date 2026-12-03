/**
 * Feature: help – friendly hover tips for the main controls.
 * Shown by <Tips /> for any element with `data-tip` (and for plain `title`s).
 * German versions are in ./help.de.ts.
 */
export const TAB_TIPS: Record<string, string> = {
  tasks: 'Your to-do lists. Write down everything you need to do, then pick what to do today.',
  timer: 'A focus timer: work for 25 minutes, then take a short break. It helps you start and keep going.',
  topics: 'Big things you are working on, each with its small steps – shown day by day.',
  progress: 'A timeline that shows how far along each project and task is.',
  report: 'How much time you spent focusing, and on what.',
  summary: 'A friendly look back at your week, in words and pictures.',
  sounds: 'Calm background sounds like rain or birds to help you concentrate.',
  achievements: 'Small rewards for good habits – just for fun.',
  help: 'Step-by-step help. Search for what you want to do.',
  settings: 'Change the language, timer lengths, sounds, sync and more.'
}

export const LIST_TIPS: Record<string, string> = {
  inbox: 'New tasks without a date or project land here. Sort them later.',
  today: 'Everything planned for today, due today or in progress.',
  upcoming: 'Tasks with a date in the coming days, sorted by day.',
  all: 'Every open task in one place.',
  someday: 'Ideas for “one day, maybe”. Out of sight until you need them.',
  waiting: 'Tasks where you are waiting for someone, or something is in the way.',
  reminders: 'Every task with a reminder, soonest first.',
  logbook: 'Finished and cancelled tasks – your record of what you did.'
}

export const TIPS = {
  quickAdd: 'Type what you need to do and press Enter. That’s all!',
  viewMode: 'List shows tasks one under another. Kanban shows them as cards in columns: to do, doing, done.',
  timerStart: 'Start the focus timer. When it rings, take a short break.',
  boardOptions: 'Choose how the cards are grouped: by topic, by project, or not at all.',
  help: 'Need help? Search for what you want to do.'
}

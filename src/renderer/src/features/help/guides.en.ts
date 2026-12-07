/**
 * How-to guides – English. Keep the same ids, order and `showMe` targets as
 * guides.de.ts. Tone: warm, calm, short sentences, no jargon.
 */
import type { GuideSet } from './guides'

export const en: GuideSet = {
  intro: {
    title: 'Hello! What would you like to do?',
    text: 'Type a few words below – like “remind”, “today” or “waiting” – or pick one of the topics. Every guide is short, with an example and a “Show me” button that points at the right spot.'
  },
  categories: {
    start: 'Start here',
    plan: 'Plan your day',
    track: 'Keep track of things',
    focus: 'Stay focused',
    look: 'Look back',
    devices: 'Phone, computer & your data'
  },
  concepts: [
    { term: 'Task', emoji: '📝', text: 'Anything you want to do, big or small. “Buy stamps” is a task. So is “Write the report”.' },
    { term: 'Sub-task', emoji: '🪜', text: 'A small step inside a bigger task. “Write the report” could have “Collect the numbers” and “Write the summary”.' },
    { term: 'Project', emoji: '📁', text: 'A folder for tasks that belong together, like “Garden” or “Job search”. Each project gets its own colour.' },
    { term: 'Topic', emoji: '🗂️', text: 'A label for a bigger theme, like “Tax return 2025” – similar to a tag. Give tasks the same topic and they are grouped together on the board and the Topics page.' },
    { term: 'Status', emoji: '🚦', text: 'Where a task stands: To do, Doing, Waiting (for someone), Blocked (something is in the way), In review, Done.' },
    { term: 'Reminder', emoji: '⏰', text: 'A little nudge at a time you choose, so you don’t have to keep everything in your head.' },
    { term: 'Pomodoro', emoji: '🍅', text: '25 minutes of focused work, then 5 minutes of rest. Named after a tomato-shaped kitchen timer.' },
    { term: 'Kanban board', emoji: '🗃️', text: 'Your tasks as cards in columns, like sticky notes on a wall. Move a card to the right as it gets done.' },
    { term: 'Inbox', emoji: '📥', text: 'The place for things you jotted down quickly. Sort them into a day or project when you have a moment.' }
  ],
  guides: [
    {
      id: 'first-task',
      category: 'start',
      emoji: '✍️',
      title: 'Write down my first task',
      keywords: 'add new create task todo write note start begin',
      story: [
        'Think of FocusForge as a notebook that never gets lost. The first step is simply to write something down – it doesn’t have to be perfect.',
        'Once it is written down, your head can let go of it. That alone often feels lighter.'
      ],
      steps: ['Open “Today” on the left.', 'Click the line that says “Add a task…”.', 'Type what you need to do and press Enter.'],
      example: 'Type “Call the dentist” and press Enter. It appears in your list right away.',
      showMe: [{ route: '/list/today', target: 'quick-add', title: 'Type here', text: 'Write your task here and press Enter.' }]
    },
    {
      id: 'plan-day',
      category: 'plan',
      emoji: '📅',
      title: 'Plan something for today or another day',
      keywords: 'date day plan schedule tomorrow when due deadline calendar upcoming',
      story: [
        'Not everything needs doing today. Giving a task a day is like putting a letter in the right pile: it waits quietly until its day comes.',
        '“Do on” is the day you want to work on it. “Deadline” is the last possible day.'
      ],
      steps: ['Click a task to open its details on the right.', 'Pick a day under “Do on” – or press “Today”.', 'Optional: set a “Deadline”. Late tasks turn red so you notice them.'],
      example: 'Open “Renew passport”, set “Do on” to next Monday. On Monday it shows up in “Today” by itself.',
      showMe: [{ route: '/list/upcoming', target: 'lists', title: 'Upcoming', text: '“Upcoming” shows every task with a date, sorted by day.' }]
    },
    {
      id: 'subtasks',
      category: 'plan',
      emoji: '🪜',
      title: 'Break a big job into small steps',
      keywords: 'subtask sub-task steps split break down checklist parts',
      story: [
        'Big jobs feel heavy because we see them all at once. Splitting them into small steps makes the first one easy to start.',
        'Each step can be ticked off on its own – and you see the progress grow.'
      ],
      steps: ['Click the big task to open it.', 'Under “Sub-tasks”, type a step and press Enter. Repeat.', 'Click a step to open it on its own: give it a date, a reminder or even its own steps.'],
      example: '“Clear out the cellar” → “Sort the boxes”, “Take old paint to recycling”, “Sweep the floor”.'
    },
    {
      id: 'reminder',
      category: 'track',
      emoji: '⏰',
      title: 'Remind me to do something',
      keywords: 'remind reminder alarm notify notification alert later remember calendar',
      story: [
        'A reminder is like a kind friend tapping your shoulder at the right moment. You set it once and can forget about it.',
        'The app shows a notification at that time. If you want a reminder even when the app is closed, add it to your calendar with one click.'
      ],
      steps: [
        'Open the task.',
        'Under “Reminder”, choose a quick option like “Tomorrow 9:00” – or pick any date and time.',
        'Optional: press “Add to Google Calendar” so your phone reminds you too.'
      ],
      example: 'Task “Pick up the prescription at the pharmacy” → reminder “Tomorrow 9:00”.',
      showMe: [{ route: '/list/reminders', target: 'lists', title: 'All your reminders', text: 'The “Reminders” list shows every reminder you set, soonest first.' }]
    },
    {
      id: 'waiting',
      category: 'track',
      emoji: '⏳',
      title: 'I’m waiting for someone to reply',
      keywords: 'waiting wait reply answer someone follow up followup response letter email',
      story: [
        'Some things are out of your hands for a while – a letter from an office, an answer from a friend. It’s easy to forget them.',
        'Mark the task as “Waiting”, note who you are waiting for, and pick a day to check again. The app will nudge you then.'
      ],
      steps: ['Open the task and set “Status” to “Waiting”.', 'Under “Waiting on”, write who or what – e.g. “reply from the tax office”.', 'Under “Follow up on”, choose when to check again.'],
      example: 'You sent documents to the pension office. Status “Waiting”, waiting on “Pension office”, follow up “In 3 days”.',
      showMe: [{ route: '/list/waiting', target: 'lists', title: 'Waiting & blocked', text: 'Everything you are waiting for is collected here.' }]
    },
    {
      id: 'blocked',
      category: 'track',
      emoji: '⛔',
      title: 'Something is stuck',
      keywords: 'blocked stuck problem cannot obstacle missing hold',
      story: [
        'Sometimes you can’t go on – a document is missing, or you need someone’s help first. That’s normal.',
        'Marking it as “Blocked” and writing down why takes the worry out of your head, and you can see at a glance what needs sorting.'
      ],
      steps: ['Open the task and set “Status” to “Blocked”.', 'Under “Blocked by”, write what is in the way.', 'Optional: set “Follow up on” to look at it again later.'],
      example: '“Apply for the course” is blocked by “certificate not yet translated”.'
    },
    {
      id: 'done',
      category: 'start',
      emoji: '✅',
      title: 'Mark something as done (or undo it)',
      keywords: 'done finish complete tick check undo cancel remove delete',
      story: ['Ticking a task off is the best part! Done tasks move to the “Logbook”, so nothing is lost.', 'Changed your mind? Untick it, and it comes back.'],
      steps: ['Click the round box in front of a task.', 'To undo, open the “Logbook” and click the box again.', 'Not needed any more? Set its status to “Cancelled” – it is kept, but out of the way.'],
      example: 'You called the dentist – tick it. Feels good, doesn’t it?'
    },
    {
      id: 'timer',
      category: 'focus',
      emoji: '🍅',
      title: 'Focus with the tomato timer',
      keywords: 'timer pomodoro focus concentrate work start break tomato',
      story: [
        'When a job feels too big, promise yourself only 25 minutes. That’s all. When the timer rings, you rest for 5 minutes.',
        'Many people find that once they have started, the job is much easier than it seemed.'
      ],
      steps: ['Press the small ▶ next to any task – or open the “Timer” tab.', 'Work on that one thing until it rings.', 'Take your break: stand up, stretch, have some water.'],
      example: 'Press ▶ next to “Sort the boxes”. 25 minutes later you have earned a cup of tea.',
      showMe: [{ route: '/timer', target: 'timer-start', title: 'Start here', text: 'Press this big button to start 25 minutes of focus.' }]
    },
    {
      id: 'sounds',
      category: 'focus',
      emoji: '🌧️',
      title: 'Play calm background sounds',
      keywords: 'sound sounds noise music rain birds calm quiet relax background',
      story: ['Gentle sounds like rain or birds can soften the noise around you and help you settle.'],
      steps: ['Open the “Sounds” tab.', 'Click a sound to start it. Mix several if you like.', 'Use the slider to make it louder or quieter.'],
      example: 'Rain plus a little fireplace makes a cosy afternoon of paperwork.'
    },
    {
      id: 'topic',
      category: 'plan',
      emoji: '🗂️',
      title: 'Keep a big topic with all its steps together',
      keywords: 'topic group theme big project lane steps together collect',
      story: [
        'A topic is like a box with a label, for example “Tax return 2025”. Everything that belongs to it goes in the box.',
        'On the board, each topic gets its own row, and the “Topics” tab shows what is on today for each one.'
      ],
      steps: ['Open a task and find the “Topic” field.', 'Choose a topic – or pick “+ New topic…” and type a name, like a tag.', 'Give the other tasks the same topic. Their sub-tasks belong to it too.', 'Open the “Topics” tab to see each topic and what is due today.'],
      example: 'Topic “Moving house” with steps “Book the van”, “Change address at the bank”, “Pack the kitchen”.',
      showMe: [{ target: 'tab-topics', title: 'Topics', text: 'All your topics, day by day.' }]
    },
    {
      id: 'board',
      category: 'track',
      emoji: '🗃️',
      title: 'See my tasks as cards on a board',
      keywords: 'kanban board cards columns lanes swimlanes jira group status drag',
      story: [
        'Imagine sticky notes on a wall in columns: “To do”, “Doing”, “Done”. When you start something you move its note along. That is a Kanban board.',
        'You can also group the cards by topic or project – each gets its own row or column.'
      ],
      steps: ['Above your list, switch from “List” to “Kanban”.', 'Drag a card into another column to change its status.', 'Use “Group by” to sort the cards by topic or project.'],
      example: 'Drag “Write the letter” from “To do” to “Doing” when you sit down to write it.',
      showMe: [{ route: '/list/all', target: 'view-mode', title: 'Switch the view', text: 'Click “Kanban” to see your tasks as cards.' }]
    },
    {
      id: 'project',
      category: 'plan',
      emoji: '📁',
      title: 'Keep tasks for one area of life together',
      keywords: 'project folder area category group colour color',
      story: ['Projects are like coloured folders: “Home”, “Health”, “Job search”. A quick look tells you how far along each one is.'],
      steps: ['Click “Add project” at the bottom left and give it a name.', 'Open a task and choose the project under “Project”.', 'Click the project on the left to see only its tasks.'],
      example: 'Project “Garden” with “Buy seeds”, “Fix the fence”, “Plant tomatoes”.'
    },
    {
      id: 'week',
      category: 'look',
      emoji: '📊',
      title: 'Look back at my week',
      keywords: 'week summary review report look back progress chart statistics',
      story: [
        'At the end of the week it’s good to pause and notice what you managed – often more than it felt like.',
        'The “Week” tab tells you in plain words what you finished, where your time went and what is still waiting.'
      ],
      steps: ['Open the “Week” tab.', 'Read the short summary at the top. Use “Copy” to paste it anywhere.', 'Use “‹ Previous” to look at earlier weeks.'],
      example: '“You finished 6 tasks … 2 tasks are waiting – check follow-ups before next week.”',
      showMe: [{ target: 'tab-summary', title: 'Your week', text: 'Open this tab for your weekly summary.' }]
    },
    {
      id: 'devices',
      category: 'devices',
      emoji: '📱',
      title: 'Use it on my phone and computer',
      keywords: 'phone mobile computer install app sync google microsoft outlook hotmail onedrive devices home screen',
      story: [
        'You can keep the app on your phone’s home screen like any other app. If you sign in with Google or Microsoft (Outlook, Hotmail, work or school), your phone and computer show the same tasks.',
        'Your tasks are kept in a folder in your own Google Drive or OneDrive – nobody else can see them.'
      ],
      steps: [
        'On your phone, open the app’s web address and choose “Add to Home screen” (Android: ⋮ menu; iPhone: Share button).',
        'Open Settings → account sync and sign in with Google or Microsoft.',
        'Do the same on your other devices.'
      ],
      example: 'Add a task on the computer in the morning – it’s on your phone by lunchtime.',
      showMe: [{ target: 'tab-settings', title: 'Settings', text: 'Google sync is in Settings.' }]
    },
    {
      id: 'language',
      category: 'devices',
      emoji: '🌍',
      title: 'Change the language',
      keywords: 'language german english deutsch sprache translate',
      story: ['FocusForge speaks English and German. You can switch at any time; nothing else changes.'],
      steps: ['Open “Settings”.', 'Under “Language”, choose English or Deutsch.'],
      example: 'Choose “Deutsch” – all buttons and help texts switch to German.',
      showMe: [{ route: '/settings', target: 'settings-language', title: 'Language', text: 'Pick your language here.' }]
    },
    {
      id: 'backup',
      category: 'devices',
      emoji: '💾',
      title: 'Make a backup of my data',
      keywords: 'backup export save copy data restore import file safe',
      story: ['A backup is a copy of all your tasks in one file – like a photocopy of your notebook. Good to have, just in case.'],
      steps: ['Open “Settings” and scroll to “Your data”.', 'Press “Backup (JSON)” and keep the file somewhere safe.', 'To bring it back later, use “Restore backup”.'],
      example: 'Make a backup once a month and save it to a USB stick.'
    }
  ]
}

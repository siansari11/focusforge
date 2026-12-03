/**
 * Feature: help – the guided tour. Shown once per device after the welcome
 * screen; replay it from How-to or Settings. Texts are English keys for tr().
 */
import { dispatch } from '../../state/store'
import { tr } from '../i18n'
import { startSpotlight, type SpotStep } from './Spotlight'

export const TOUR: SpotStep[] = [
  {
    route: '/list/today',
    title: 'Hello and welcome! 👋',
    text: "Let me show you around. It takes about a minute, and you can stop whenever you like. Nothing you do here can break anything – so feel free to try things out."
  },
  {
    route: '/list/today',
    target: 'lists',
    title: 'Your lists',
    text: '“Today” is the most important one: it shows what you planned for today – like the note on your fridge. “Inbox” catches everything you have not sorted yet.'
  },
  {
    route: '/list/today',
    target: 'quick-add',
    title: 'Write down a task',
    text: 'Click here, type something you need to do – for example “Call the doctor” – and press Enter. That’s all. Click a task later to add a date, a reminder or notes.'
  },
  {
    route: '/list/today',
    target: 'view-mode',
    title: 'Two ways to look at your tasks',
    text: '“List” shows them one under the other. “Kanban” shows them as cards in columns – like sticky notes moving from “To do” to “Doing” to “Done”.'
  },
  {
    target: 'tab-timer',
    title: 'The tomato timer 🍅',
    text: 'Hard to get started? Start the timer: 25 minutes of work, then a short break. Small, calm steps add up – and you don’t have to think about the clock.'
  },
  {
    target: 'tab-topics',
    title: 'Topics for bigger things',
    text: 'Something big, like a tax return or a move? Make it a topic and put the small steps under it. Here you see each topic day by day.'
  },
  {
    target: 'tab-summary',
    title: 'Your week at a glance',
    text: 'At the end of the week, look back here: what you finished, where your time went, and what is still waiting for someone.'
  },
  {
    target: 'tab-help',
    title: 'Help is always here',
    text: 'Not sure how to do something? Open “How to”, type what you want – like “reminder” – and I’ll walk you through it, step by step.'
  },
  {
    title: 'You’re ready! 🎉',
    text: 'Take your time. Start with one small task for today. You can replay this tour any time from “How to”.'
  }
]

export function startTour(): void {
  startSpotlight(
    TOUR.map((s) => ({ ...s, title: tr(s.title), text: tr(s.text) })),
    () => void dispatch({ type: 'settings/update', patch: { tourCompletedAt: new Date().toISOString() } })
  )
}

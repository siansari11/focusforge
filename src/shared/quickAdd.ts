/**
 * Quick-add syntax so tasks can be captured without touching the mouse:
 *
 *   "Write report @computer #work !2 ~3"
 *     @context   GTD context
 *     #tag       tag (created if new)
 *     !0-3       priority
 *     ~N         estimated pomodoros
 */
import type { Priority } from './types'

export interface ParsedQuickAdd {
  title: string
  context?: string
  tagNames: string[]
  priority?: Priority
  estimatedPomodoros?: number
}

export function parseQuickAddText(text: string): ParsedQuickAdd {
  const out: ParsedQuickAdd = { title: '', tagNames: [] }
  out.title = text
    .replace(/(^|\s)@([\w][\w-]*)/g, (_m, s: string, c: string) => ((out.context = `@${c}`), s))
    .replace(/(^|\s)#([\w][\w-]*)/g, (_m, s: string, t: string) => (out.tagNames.push(t), s))
    .replace(/(^|\s)!([0-3])(?=\s|$)/g, (_m, s: string, p: string) => ((out.priority = Number(p) as Priority), s))
    .replace(/(^|\s)~(\d{1,2})(?=\s|$)/g, (_m, s: string, n: string) => ((out.estimatedPomodoros = Number(n)), s))
    .replace(/\s+/g, ' ')
    .trim()
  return out
}

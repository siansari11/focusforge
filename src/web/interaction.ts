/**
 * Sign-in windows (Google, Microsoft) may only open during a user action.
 * Opening them on their own made the page lose and regain focus, which
 * triggered another sync and another window – a flicker loop.
 */
let depth = 0

export function isInteractive(): boolean {
  return depth > 0
}

export async function withClick<T>(fn: () => Promise<T>): Promise<T> {
  depth++
  try {
    return await fn()
  } finally {
    depth--
  }
}

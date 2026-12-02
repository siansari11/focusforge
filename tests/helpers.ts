import { reduce, type Action } from '@shared/actions'
import { emptyData } from '@shared/defaults'
import type { AppData, ID } from '@shared/types'

/** A tiny harness that applies actions with deterministic ids and clock. */
export function harness(start: AppData = emptyData(), now = '2026-03-10T09:00:00.000Z') {
  let data = start
  let n = 0
  const ctx = { now, newId: () => `id-${++n}` }
  return {
    get data() {
      return data
    },
    run(action: Action): ID {
      const r = reduce(data, action, ctx)
      data = r.data
      return r.createdId ?? ''
    }
  }
}

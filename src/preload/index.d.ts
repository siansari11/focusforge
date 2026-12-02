import type { FocusForgeApi } from '../shared/ipc'

declare global {
  interface Window {
    api: FocusForgeApi
  }
}

export {}

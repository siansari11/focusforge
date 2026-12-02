/** Must be imported first: gives the shared React app its `window.api`. */
import { createExtensionApi } from './clientApi'

window.api = createExtensionApi()

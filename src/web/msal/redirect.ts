// Microsoft sign-in popup lands here and hands the result back to the app window.
import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge'

void broadcastResponseToMainFrame().catch(() => window.close())

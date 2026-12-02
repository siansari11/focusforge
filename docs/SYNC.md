# Sync & integrations

> **Device-to-device sync is built in.** The desktop app and the Chrome extension share your data through your Google account; see [GOOGLE_SYNC_SETUP.md](GOOGLE_SYNC_SETUP.md). The engine lives in `src/shared/sync/` (`engine.ts`, `merge.ts`, `drive.ts`).
>
> This page covers something different: **integration providers** that exchange tasks with *other* apps (calendar files, Google Tasks, Microsoft To Do).

Providers live in `src/main/sync/index.ts` and implement:

```ts
interface SyncProvider {
  info(): SyncProviderInfo          // id, name, description, ready, direction
  run(store: DataStore): Promise<string>
}
```

Add an instance to the exported `providers` array and it appears under **Settings → Sync & integrations**.

## Built in

| Provider | Status |
|---|---|
| **Calendar (.ics)** | ✅ Exports every open task with a deadline or "do on" date as an all-day event. Import the file into Outlook, Google Calendar or Apple Calendar. |
| **Google Tasks** | 🧩 Stub. Needs an OAuth client id. |
| **Microsoft To Do** | 🧩 Stub. Needs an Azure app registration. |

The two task services aren't enabled out of the box. Each needs an OAuth client that *you* register, because shipping a shared secret inside an open-source desktop app isn't safe.

## Implementing Microsoft To Do (outline)

1. In the Azure portal, register a **public client** app and enable *Allow public client flows*. Add the delegated permission `Tasks.ReadWrite`.
2. Set `FOCUSFORGE_MS_CLIENT_ID` in the environment, or add a field in Settings.
3. In `run()`:
   - Use the **device code flow**: `POST https://login.microsoftonline.com/common/oauth2/v2.0/devicecode`. Show the user code in a dialog, then poll `/token`.
   - Store the refresh token with Electron `safeStorage`.
   - Make sure a list exists: `GET/POST https://graph.microsoft.com/v1.0/me/todo/lists` (named "FocusForge").
   - Push each task: `POST/PATCH /me/todo/lists/{id}/tasks`. Save the remote id on the task (add an `externalIds: Record<string,string>` field; see EXTENDING.md).
   - Pull remote changes with delta queries: `.../tasks/delta`. Map them back with `task/add` and `task/update` actions.

## Implementing Google Tasks (outline)

1. In Google Cloud Console, create an OAuth client of type **Desktop app** and enable the *Tasks API*.
2. Use the loopback redirect flow. Start an `http://127.0.0.1:<random>` listener in the main process, open the consent URL with `shell.openExternal`, and exchange the code with PKCE.
3. Endpoints: `https://tasks.googleapis.com/tasks/v1/users/@me/lists` and `.../lists/{id}/tasks`.
4. Use the same id-mapping and conflict rules as above. The newest `updatedAt` wins.

## Conflict policy (suggested)

- Map entities by stored remote id, never by title.
- Last-writer-wins on `updatedAt`. Deletions are tombstoned for one sync cycle.
- Sub-tasks: Google Tasks supports one level (`parent`). Microsoft To Do uses checklist items (`/checklistItems`).

import { describe, expect, it } from 'vitest'
import { emptyData } from '@shared/defaults'
import { AppStore } from '@shared/host/appStore'
import { migrate } from '@shared/migrations'
import type { RemoteFileInfo, RemoteStore } from '@shared/sync/drive'
import { SyncEngine, parseSyncFile, serializeSyncFile, type PersistedSyncState } from '@shared/sync/engine'
import { mergeData, syncFingerprint } from '@shared/sync/merge'
import type { AppData } from '@shared/types'
import { harness } from './helpers'

/* ------------------------------------------------------------------ fakes */

/** In-memory stand-in for the Drive app-data file. */
class FakeRemote implements RemoteStore {
  content: string | null = null
  version = 0
  uploads = 0
  downloads = 0
  fail = false
  async head(): Promise<RemoteFileInfo | null> {
    if (this.fail) throw new Error('offline')
    return this.content === null ? null : { id: 'f', version: String(this.version), size: this.content.length }
  }
  async download(): Promise<string> {
    this.downloads++
    return this.content!
  }
  async upload(content: string): Promise<RemoteFileInfo> {
    if (this.fail) throw new Error('offline')
    this.uploads++
    this.content = content
    this.version++
    return { id: 'f', version: String(this.version), size: content.length }
  }
  data(): AppData {
    return parseSyncFile(this.content!)
  }
}

class MemoryStorage {
  saved: PersistedSyncState | null = null
  async load() {
    return this.saved
  }
  async save(s: PersistedSyncState) {
    this.saved = { ...s }
  }
}

let ids = 0
function device(remote: RemoteStore | null, storage = new MemoryStorage(), initial: AppData = emptyData()) {
  const store = new AppStore({ initial, persist: () => undefined, newId: () => `id-${++ids}` })
  const engine = new SyncEngine({ host: { get: () => store.get(), applyRemote: (d) => store.applyRemote(d) }, storage, remote: () => remote, device: 'test' })
  store.subscribe((_d, source) => source === 'local' && engine.markDirty())
  return { store, engine, storage }
}

/** "Today" for merges of the 2026-01 fixtures (inside the tombstone TTL). */
const NOW = new Date('2026-01-10T00:00:00.000Z')

const titles = (d: AppData): string[] => d.tasks.map((t) => t.title).sort()

/* ------------------------------------------------------------------ merge */

describe('mergeData', () => {
  it('keeps the newest edit of each task', () => {
    const base = harness(undefined, '2026-01-01T00:00:00.000Z')
    const id = base.run({ type: 'task/add', task: { title: 'v0' } })
    const a = harness(base.data, '2026-01-02T00:00:00.000Z')
    a.run({ type: 'task/update', id, patch: { title: 'from A' } })
    const b = harness(base.data, '2026-01-03T00:00:00.000Z')
    b.run({ type: 'task/update', id, patch: { title: 'from B' } })
    expect(titles(mergeData(a.data, b.data))).toEqual(['from B'])
    expect(titles(mergeData(b.data, a.data))).toEqual(['from B'])
  })

  it('unions additions from both sides', () => {
    const a = harness(undefined, '2026-01-01T00:00:00.000Z')
    a.run({ type: 'task/add', task: { title: 'only A' } })
    const b = harness(undefined, '2026-01-01T00:00:00.000Z')
    b.run({ type: 'task/add', task: { title: 'only B' } })
    // harness ids collide ("id-1"), so give B distinct ids
    const bData = { ...b.data, tasks: b.data.tasks.map((t) => ({ ...t, id: `b-${t.id}` })) }
    expect(titles(mergeData(a.data, bData))).toEqual(['only A', 'only B'])
  })

  it('applies deletions via tombstones and drops orphaned sub-tasks', () => {
    const base = harness(undefined, '2026-01-01T00:00:00.000Z')
    const parent = base.run({ type: 'task/add', task: { title: 'parent' } })
    base.run({ type: 'task/add', task: { title: 'child', parentId: parent } })
    const a = harness(base.data, '2026-01-02T00:00:00.000Z')
    a.run({ type: 'task/delete', id: parent })
    // B still has both
    const merged = mergeData(base.data, a.data, NOW)
    expect(merged.tasks).toHaveLength(0)
    expect(merged.tombstones.map((t) => t.id)).toContain(parent)
  })

  it('an edit made after a deletion resurrects the item', () => {
    const base = harness(undefined, '2026-01-01T00:00:00.000Z')
    const id = base.run({ type: 'task/add', task: { title: 't' } })
    const a = harness(base.data, '2026-01-02T00:00:00.000Z')
    a.run({ type: 'task/delete', id })
    const b = harness(base.data, '2026-01-03T00:00:00.000Z')
    b.run({ type: 'task/update', id, patch: { title: 'still needed' } })
    expect(titles(mergeData(a.data, b.data, NOW))).toEqual(['still needed'])
  })

  it('moves tasks of a deleted project to the Inbox', () => {
    const base = harness(undefined, '2026-01-01T00:00:00.000Z')
    const p = base.run({ type: 'project/add', project: { name: 'P' } })
    base.run({ type: 'task/add', task: { title: 't', projectId: p } })
    const a = harness(base.data, '2026-01-02T00:00:00.000Z')
    a.run({ type: 'project/delete', id: p, keepTasks: true })
    const merged = mergeData(base.data, a.data, NOW)
    expect(merged.projects).toHaveLength(0)
    expect(merged.tasks[0].projectId).toBeNull()
  })

  it('keeps device-local settings and takes newer synced settings', () => {
    const a = harness(undefined, '2026-01-01T00:00:00.000Z')
    a.run({ type: 'settings/update', patch: { widget: { opacity: 0.6 } } })
    const b = harness(undefined, '2026-01-05T00:00:00.000Z')
    b.run({ type: 'settings/update', patch: { focusMinutes: 50, widget: { opacity: 0.9 } } })
    const merged = mergeData(a.data, b.data)
    expect(merged.settings.focusMinutes).toBe(50)
    expect(merged.settings.widget.opacity).toBe(0.6)
  })

  it('is deterministic: both directions produce the same fingerprint', () => {
    const a = harness(undefined, '2026-01-01T00:00:00.000Z')
    const id = a.run({ type: 'task/add', task: { title: 'same time A' } })
    const b = { ...a.data, tasks: a.data.tasks.map((t) => ({ ...t, title: 'same time B' })) }
    expect(syncFingerprint(mergeData(a.data, b))).toBe(syncFingerprint(mergeData(b, a.data)))
    expect(id).toBeTruthy()
  })

  it('unions focus sessions', () => {
    const a = harness()
    a.run({ type: 'session/record', session: { phase: 'focus', taskId: null, projectId: null, startedAt: '2026-01-01T09:00:00Z', endedAt: 'x', seconds: 1500, completed: true } })
    const b = { ...emptyData(), sessions: [{ ...a.data.sessions[0], id: 'other', startedAt: '2026-01-01T10:00:00Z' }] }
    expect(mergeData(a.data, b).sessions).toHaveLength(2)
  })
})

/* ------------------------------------------------------------------ engine */

describe('SyncEngine', () => {
  it('uploads local data on first sign-in when the cloud is empty', async () => {
    const remote = new FakeRemote()
    const { store, engine } = device(remote)
    store.dispatch({ type: 'task/add', task: { title: 'hello' } })
    await engine.syncNow()
    expect(remote.uploads).toBe(1)
    expect(titles(remote.data())).toEqual(['hello'])
    expect(engine.status().dirty).toBe(false)
  })

  it('the 5-minute window does nothing when nothing changed', async () => {
    const remote = new FakeRemote()
    const { store, engine } = device(remote)
    store.dispatch({ type: 'task/add', task: { title: 'x' } })
    await engine.syncNow()
    await engine.syncIfDirty()
    await engine.syncIfDirty()
    expect(remote.uploads).toBe(1)
    store.dispatch({ type: 'task/add', task: { title: 'y' } })
    expect(engine.status().dirty).toBe(true)
    await engine.syncIfDirty()
    expect(remote.uploads).toBe(2)
  })

  it('two devices converge through the cloud file', async () => {
    const remote = new FakeRemote()
    const desktop = device(remote)
    const browser = device(remote)
    desktop.store.dispatch({ type: 'task/add', task: { title: 'made on desktop' } })
    await desktop.engine.syncNow()
    await browser.engine.recover() // browser opens → pulls
    expect(titles(browser.store.get())).toEqual(['made on desktop'])
    browser.store.dispatch({ type: 'task/add', task: { title: 'made in browser' } })
    await browser.engine.syncIfDirty()
    await desktop.engine.syncNow()
    expect(titles(desktop.store.get())).toEqual(['made in browser', 'made on desktop'])
  })

  it('pulling remote data does not mark the device dirty', async () => {
    const remote = new FakeRemote()
    const a = device(remote)
    a.store.dispatch({ type: 'task/add', task: { title: 'a' } })
    await a.engine.syncNow()
    const b = device(remote)
    await b.engine.recover()
    expect(b.engine.status().dirty).toBe(false)
    expect(remote.uploads).toBe(1)
  })

  it('recovers edits after an abrupt exit (dirty flag persisted)', async () => {
    const remote = new FakeRemote()
    const storage = new MemoryStorage()
    const first = device(remote, storage)
    await first.engine.whenReady()
    first.store.dispatch({ type: 'task/add', task: { title: 'unsaved edit' } })
    await Promise.resolve()
    // …process killed before the 5-minute window. Data was saved locally:
    expect(storage.saved?.dirty).toBe(true)
    const relaunched = device(remote, storage, first.store.get())
    await relaunched.engine.recover()
    expect(titles(remote.data())).toEqual(['unsaved edit'])
    expect(relaunched.engine.status().dirty).toBe(false)
  })

  it('flush pushes pending edits (quit / sign-out)', async () => {
    const remote = new FakeRemote()
    const { store, engine } = device(remote)
    store.dispatch({ type: 'task/add', task: { title: 'last edit' } })
    expect(await engine.flush(1000)).toBe(true)
    expect(titles(remote.data())).toEqual(['last edit'])
  })

  it('keeps data dirty and reports the error when offline', async () => {
    const remote = new FakeRemote()
    remote.fail = true
    const { store, engine } = device(remote)
    store.dispatch({ type: 'task/add', task: { title: 'x' } })
    await engine.syncNow()
    expect(engine.status().dirty).toBe(true)
    expect(engine.status().lastError).toMatch(/offline/)
    remote.fail = false
    await engine.syncIfDirty()
    expect(engine.status()).toMatchObject({ dirty: false, lastError: null })
  })

  it('skips downloading when the cloud file has not changed', async () => {
    const remote = new FakeRemote()
    const a = device(remote)
    a.store.dispatch({ type: 'task/add', task: { title: 'x' } })
    await a.engine.syncNow()
    await a.engine.syncNow()
    await a.engine.syncNow()
    expect(remote.downloads).toBe(0)
  })

  it('does nothing while signed out', async () => {
    const { store, engine } = device(null)
    store.dispatch({ type: 'task/add', task: { title: 'x' } })
    await engine.syncNow()
    expect(engine.status()).toMatchObject({ signedIn: false, dirty: true })
  })
})

describe('sync file & schema v2', () => {
  it('round-trips through the compact file format', () => {
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'round trip' } })
    const text = serializeSyncFile(h.data, 'test')
    expect(text).not.toContain('\n')
    expect(titles(parseSyncFile(text))).toEqual(['round trip'])
  })

  it('upgrades v1 files with sync metadata', () => {
    const d = migrate({ schemaVersion: 1, projects: [{ id: 'p', name: 'P', createdAt: '2026-01-01T00:00:00.000Z' }], tags: [{ id: 't', name: 'x' }] })
    expect(d.schemaVersion).toBe(2)
    expect(d.projects[0].updatedAt).toBe('2026-01-01T00:00:00.000Z')
    expect(d.tags[0].updatedAt).toBeTruthy()
    expect(d.tombstones).toEqual([])
  })

  it('"clear all data" tombstones everything so it syncs as deletions', () => {
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'a' } })
    h.run({ type: 'project/add', project: { name: 'P' } })
    const before = h.data
    h.run({ type: 'data/replace', data: emptyData() })
    expect(h.data.tombstones).toHaveLength(2)
    expect(mergeData(h.data, before, new Date('2026-03-11')).tasks).toHaveLength(0)
  })
})

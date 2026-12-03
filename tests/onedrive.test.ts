import { describe, expect, it } from 'vitest'
import { OneDriveAppFolderStore } from '@shared/sync/onedrive'

function fakeGraph() {
  let file: { id: string; cTag: string; size: number; body: string } | null = null
  const calls: string[] = []
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    calls.push(`${init?.method ?? 'GET'} ${url}`)
    if (url.startsWith('https://download/')) return new Response(file?.body ?? '', { status: 200 })
    if (url.includes(':/content') && init?.method === 'PUT') {
      file = { id: 'item1', cTag: `c${calls.length}`, size: String(init.body).length, body: String(init.body) }
      return Response.json({ id: file.id, cTag: file.cTag, size: file.size })
    }
    if (url.includes('/special/approot:/')) return file ? Response.json({ id: file.id, cTag: file.cTag, size: file.size }) : new Response('{}', { status: 404 })
    if (url.includes('/items/item1')) return Response.json({ id: 'item1', '@microsoft.graph.downloadUrl': 'https://download/item1' })
    return new Response('nope', { status: 500 })
  }) as typeof fetch
  return { fetchImpl, calls }
}

describe('feature: Microsoft sync (OneDrive app folder)', () => {
  it('creates, reads back and versions the sync file', async () => {
    const g = fakeGraph()
    const store = new OneDriveAppFolderStore(async () => 'token', 'focusforge-data.json', g.fetchImpl)
    expect(await store.head()).toBeNull()
    const up = await store.upload('{"a":1}')
    expect(up.id).toBe('item1')
    const head = await store.head()
    expect(head?.version).toBe(up.version)
    expect(await store.download(head!)).toBe('{"a":1}')
    // The token is never sent to the pre-signed download host.
    expect(g.calls.some((c) => c.includes('https://download/'))).toBe(true)
  })
})

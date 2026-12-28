import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Entry } from '@shared/types'
import { useUiStore } from '@/stores/ui'
import { useListStore } from './store'

/** The server: one document, its own rev, and the ways it can fail. */
const server = {
  doc: null as { data: Entry[]; rev: number } | null,
  down: false,
  /** Runs once after the change is stored, before the answer. */
  afterPut: null as (() => void) | null,
  puts: 0,
}

function answer(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status })
}

async function fakeFetch(_url: string, init: RequestInit): Promise<Response> {
  if (server.down) throw new TypeError('Failed to fetch')
  if (init.method === 'GET') {
    return server.doc ? answer(200, server.doc) : answer(404, { error: 'not_found' })
  }
  server.puts++
  const { data, rev } = JSON.parse(init.body as string) as { data: Entry[]; rev: number }
  if (rev !== (server.doc?.rev ?? 0)) return answer(409, server.doc)
  server.doc = { data, rev: rev + 1 }
  const after = server.afterPut
  server.afterPut = null
  after?.()
  return answer(200, { rev: rev + 1 })
}

const stored = new Map<string, string>()
const A: Entry = { id: 1, name: 'A', state: 'grey' }
const B: Entry = { id: 2, name: 'B', state: 'grey' }
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const states = (entries: Entry[]) => entries.map((e) => `${e.name} ${e.state}`)

/** The page opens (again) with what the browser stored. */
function open() {
  setActivePinia(createPinia())
  return useListStore()
}
const settle = () => vi.advanceTimersByTimeAsync(1000)

beforeEach(() => {
  vi.useFakeTimers()
  stored.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  })
  vi.stubGlobal('fetch', vi.fn(fakeFetch))
  Object.assign(server, { doc: { data: copy([A, B]), rev: 7 }, down: false, puts: 0 })
})
afterEach(async () => {
  await vi.runOnlyPendingTimersAsync()
  vi.clearAllTimers()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('list', () => {
  it('sends several quick taps together and stores what the server has', async () => {
    const list = open()
    await list.sync()
    list.cycle(1)
    list.cycle(1)
    list.cycle(2)
    expect(list.unsent).toBe(true)
    await settle()
    expect(states(server.doc!.data)).toEqual(['A green', 'B yellow'])
    expect(server.puts).toBe(1)
    expect(list.unsent).toBe(false)
    expect(stored.get('sammellisteRev')).toBe('8')
    expect(stored.get('sammellistePending')).toBe('0')
  })

  it('goes round: open, nobody at home, done, open', async () => {
    const list = open()
    await list.sync()
    const seen = [1, 2, 3].map(() => (list.cycle(1), list.entries[0]!.state))
    expect(seen).toEqual(['yellow', 'green', 'grey'])
  })

  it('keeps changes without a connection, also over a restart, and sends them later', async () => {
    await open().sync()
    server.down = true
    let list = open()
    await list.sync()
    expect(list.known).toBe(true)
    list.cycle(1)
    list.add('C')
    await settle()
    expect(list.unsent).toBe(true)
    expect(list.failure).toBeTruthy()

    list = open()
    expect(states(list.entries)).toEqual(['A yellow', 'B grey', 'C grey'])
    server.down = false
    // Meanwhile on another device.
    server.doc = { data: [A, { ...B, state: 'green' }], rev: 8 }
    await list.sync()
    expect(states(server.doc.data)).toEqual(['A yellow', 'B green', 'C grey'])
    expect(list.unsent).toBe(false)
    expect(useUiStore().toasts.map((toast) => toast.kind)).toEqual(['info'])
  })

  it('tries again on its own', async () => {
    const list = open()
    await list.sync()
    server.down = true
    list.cycle(1)
    await settle()
    server.down = false
    await vi.advanceTimersByTimeAsync(30_000)
    expect(states(server.doc!.data)).toEqual(['A yellow', 'B grey'])
  })

  it('does not count its own change twice when the answer got lost', async () => {
    const list = open()
    await list.sync()
    server.afterPut = () => {
      throw new TypeError('Failed to fetch')
    }
    list.cycle(1)
    await settle()
    expect(list.unsent).toBe(true)
    await list.sync()
    expect(list.unsent).toBe(false)
    expect(states(list.entries)).toEqual(['A yellow', 'B grey'])
    expect(useUiStore().toasts).toEqual([])
  })

  it('sends what changes while an exchange runs', async () => {
    const list = open()
    await list.sync()
    list.cycle(1)
    server.afterPut = () => list.cycle(2)
    await vi.advanceTimersByTimeAsync(3000)
    expect(states(server.doc!.data)).toEqual(['A yellow', 'B yellow'])
  })

  it('puts a deleted entry back in its place, also after it was sent', async () => {
    const list = open()
    await list.sync()
    const undo = list.remove(1)
    await settle()
    expect(states(server.doc!.data)).toEqual(['B grey'])
    undo()
    await settle()
    expect(states(server.doc!.data)).toEqual(['A grey', 'B grey'])
  })

  it('takes over unsent changes of the app before the redesign', async () => {
    // Deleted B and marked A without a connection, on the state the server still has.
    stored.set('sammellisteEntries', JSON.stringify([{ ...A, state: 'green' }]))
    stored.set('sammellisteRev', '7')
    stored.set('sammellistePending', '1')
    await open().sync()
    expect(states(server.doc!.data)).toEqual(['A green'])
  })

  it('uploads the list when the server has none', async () => {
    server.doc = null
    stored.set('sammellisteEntries', JSON.stringify([A]))
    stored.set('sammellisteRev', '3')
    await open().sync()
    expect(server.doc).toEqual({ data: [A], rev: 1 })
  })

  it('knows nothing without cache and connection', async () => {
    server.down = true
    const list = open()
    await list.sync()
    expect(list.known).toBe(false)
    expect(list.error).toBe('Keine Verbindung zum Server.')
  })
})

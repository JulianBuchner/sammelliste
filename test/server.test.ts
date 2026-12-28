/** The real server as the hub starts it, on a free port and with its own database. */
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { LOCALES } from '../shared/base.ts'

const dir = mkdtempSync(join(tmpdir(), 'sammelliste-'))
const DB_PATH = join(dir, 'test.db')
let server: ChildProcess
let base = ''

async function call(method: string, path: string, body?: unknown, user: string | null = 'anna') {
  const res = await fetch(base + path, {
    method,
    headers: user ? { 'X-Hub-User': user } : {},
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  })
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

beforeAll(async () => {
  // A database of the app before the redesign.
  const db = new DatabaseSync(DB_PATH)
  db.exec(
    'CREATE TABLE docs (key TEXT PRIMARY KEY, data TEXT NOT NULL, rev INTEGER NOT NULL, updated_at TEXT NOT NULL)',
  )
  db.exec(`INSERT INTO docs VALUES ('entries', '[{"id":1,"name":"A","state":"grey"}]', 4, 'x')`)
  db.close()

  server = spawn(process.execPath, ['server/index.ts'], {
    env: { NODE_ENV: 'production', PORT: '0', DB_PATH, BODY_LIMIT_BYTES: '2000' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  base = await new Promise<string>((resolve, reject) => {
    server.once('exit', (code) => reject(new Error(`The server ended with ${code}`)))
    server.stdout!.on('data', (chunk: Buffer) => {
      const url = /http:\/\/[\d.]+:\d+/.exec(String(chunk))?.[0]
      if (url) resolve(url)
    })
  })
})
afterAll(() => {
  server.removeAllListeners('exit')
  server.kill()
  rmSync(dir, { recursive: true })
})

describe('list', () => {
  it('keeps the data of the old app and counts every change', async () => {
    const { body } = await call('GET', '/docs/entries')
    expect(body).toMatchObject({ data: [{ id: 1, name: 'A', state: 'grey' }], rev: 4 })
    expect(await call('PUT', '/docs/entries', { data: [], rev: 4 })).toEqual({
      status: 200,
      body: { rev: 5 },
    })
  })

  it('refuses an old rev and answers with its own state', async () => {
    const { status, body } = await call('PUT', '/docs/entries', { data: [1], rev: 4 })
    expect(status).toBe(409)
    expect(body).toMatchObject({ data: [], rev: 5 })
  })

  it('answers wrong requests with codes the app knows', async () => {
    const codes = await Promise.all([
      call('PUT', '/docs/entries', '{'),
      call('PUT', '/docs/entries', { rev: 5 }),
      call('PUT', '/docs/entries', { data: [], rev: -1 }),
      call('PUT', '/docs/entries', { data: 'x'.repeat(3000), rev: 5 }),
      call('GET', '/docs/other'),
    ])
    expect(codes.map(({ status, body }) => `${status} ${String(body.error)}`)).toEqual([
      '400 bad_request',
      '400 bad_request',
      '400 bad_request',
      '413 too_large',
      '404 not_found',
    ])
  })
})

describe('settings', () => {
  it('belong to the person', async () => {
    const standard = { accentColor: null, language: 'de' }
    expect((await call('GET', '/settings')).body).toEqual(standard)
    const { body } = await call('PATCH', '/settings', { accentColor: '#12ab9f', language: 'en' })
    expect(body).toEqual({ accentColor: '#12ab9f', language: 'en' })
    expect((await call('GET', '/settings', undefined, 'ben')).body).toEqual(standard)
    expect((await call('PATCH', '/settings', { accentColor: null })).body).toEqual({
      accentColor: null,
      language: 'en',
    })
  })

  it('accept every language of the app, and nothing else', async () => {
    for (const language of LOCALES) {
      expect((await call('PATCH', '/settings', { language }, 'cleo')).status).toBe(200)
    }
    for (const wrong of [{ language: 'fr' }, { accentColor: 'red' }, { theme: 'dark' }, []]) {
      expect((await call('PATCH', '/settings', wrong)).status).toBe(400)
    }
  })

  it('need a person', async () => {
    expect((await call('GET', '/settings', undefined, null)).status).toBe(403)
  })
})

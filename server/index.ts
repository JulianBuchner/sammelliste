/**
 * Backend of the list: node:http + node:sqlite, zero dependencies. The hub's deploy copies only
 * `dist`, `server` and `package.json`, so nothing here may import from `shared/` except types.
 *
 * Contract (the hub forwards `/sammelliste/api/*` here with the prefix removed):
 *   GET   /health        -> 200 { ok: true, app }
 *   GET   /docs/entries  -> 200 { data, rev, updatedAt } | 404
 *   PUT   /docs/entries  body { data, rev }  (rev = last known revision, 0 for new)
 *                        -> 200 { rev }                    (saved, new revision)
 *                        -> 409 { data, rev, updatedAt }   (somebody else was faster: their state)
 *   GET   /settings      -> 200 settings of the person (./settings.ts)
 *   PATCH /settings      body: the settings that change
 * Errors: { error: <code of shared/base.ts>, message }.
 *
 * The server trusts the hub for authentication and therefore binds to 127.0.0.1 only. The hub sets
 * X-Hub-User; outside production DEV_HUB_USER stands in.
 *
 * Env: HOST, PORT, DB_PATH, BODY_LIMIT_BYTES, DEV_HUB_USER.
 */
import { mkdirSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { ErrorCode } from '../shared/base.ts'
import { createSettings } from './settings.ts'

const APP_NAME = 'sammelliste'
const ALLOWED_KEYS: ReadonlySet<string> = new Set(['entries'])

const HOST = process.env.HOST ?? '127.0.0.1'
const PORT = Number(process.env.PORT ?? 3300)
const DB_PATH = resolve(process.env.DB_PATH ?? 'data/sammelliste.db')
const BODY_LIMIT = Number(process.env.BODY_LIMIT_BYTES ?? 25 * 1024 * 1024)
const DEV_USER = process.env.NODE_ENV === 'production' ? null : process.env.DEV_HUB_USER?.trim()

mkdirSync(dirname(DB_PATH), { recursive: true })
const db = new DatabaseSync(DB_PATH)
db.exec('PRAGMA journal_mode = WAL')
db.exec('PRAGMA synchronous = NORMAL')
db.exec(
  'CREATE TABLE IF NOT EXISTS docs (' +
    'key TEXT PRIMARY KEY, data TEXT NOT NULL, rev INTEGER NOT NULL, updated_at TEXT NOT NULL)',
)
const settings = createSettings(db)

const selectDoc = db.prepare('SELECT data, rev, updated_at FROM docs WHERE key = ?')
const updateDoc = db.prepare(
  'UPDATE docs SET data = ?, rev = rev + 1, updated_at = ? WHERE key = ? AND rev = ?',
)
const insertDoc = db.prepare('INSERT INTO docs (key, data, rev, updated_at) VALUES (?, ?, 1, ?)')

type DocRow = { data: string; rev: number; updated_at: string }

class HttpError extends Error {
  status: number
  code: ErrorCode
  constructor(status: number, code: ErrorCode, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

function send(res: ServerResponse, status: number, json: string): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
    'Cache-Control': 'no-store',
  })
  res.end(json)
}

/** `data` is stored as JSON text and goes out as it is. */
function docJson(row: DocRow): string {
  return `{"data":${row.data},"rev":${row.rev},"updatedAt":${JSON.stringify(row.updated_at)}}`
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > BODY_LIMIT) {
        req.pause()
        reject(new HttpError(413, 'too_large', 'Body too large'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolvePromise(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

async function readObject(req: IncomingMessage): Promise<Record<string, unknown>> {
  const text = await readBody(req)
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new HttpError(400, 'bad_request', 'Invalid JSON')
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'bad_request', 'The body must be an object')
  }
  return body as Record<string, unknown>
}

function personOf(req: IncomingMessage): string {
  const header = req.headers['x-hub-user']
  const user = (Array.isArray(header) ? header[0] : header)?.trim() || DEV_USER
  if (!user) throw new HttpError(403, 'forbidden', 'No X-Hub-User')
  return user
}

async function putDoc(key: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = await readObject(req)
  const { rev } = body
  if (body.data === undefined) throw new HttpError(400, 'bad_request', 'data is missing')
  if (typeof rev !== 'number' || !Number.isInteger(rev) || rev < 0) {
    throw new HttpError(400, 'bad_request', 'rev must be a whole number')
  }
  const data = JSON.stringify(body.data)
  const now = new Date().toISOString()

  // DatabaseSync is synchronous, so select + write cannot interleave with other requests.
  const current = selectDoc.get(key) as DocRow | undefined
  if (!current) {
    if (rev !== 0) {
      send(res, 409, '{"data":null,"rev":0,"updatedAt":null}')
      return
    }
    insertDoc.run(key, data, now)
    console.log(`[${APP_NAME}] PUT ${key} created rev 1 (${data.length} chars)`)
    send(res, 200, '{"rev":1}')
    return
  }
  if (updateDoc.run(data, now, key, rev).changes === 0) {
    console.log(`[${APP_NAME}] PUT ${key} conflict: client rev ${rev}, server rev ${current.rev}`)
    send(res, 409, docJson(current))
    return
  }
  console.log(`[${APP_NAME}] PUT ${key} rev ${rev} -> ${rev + 1} (${data.length} chars)`)
  send(res, 200, JSON.stringify({ rev: rev + 1 }))
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')

  if (pathname === '/health' && req.method === 'GET') {
    send(res, 200, JSON.stringify({ ok: true, app: APP_NAME }))
    return
  }

  if (pathname === '/settings' && (req.method === 'GET' || req.method === 'PATCH')) {
    const person = personOf(req)
    if (req.method === 'PATCH') {
      const invalid = settings.change(person, await readObject(req))
      if (invalid) throw new HttpError(400, 'bad_request', `Invalid setting: ${invalid}`)
    }
    send(res, 200, JSON.stringify(settings.read(person)))
    return
  }

  const key = /^\/docs\/([A-Za-z0-9_-]{1,64})$/.exec(pathname)?.[1]
  if (key && ALLOWED_KEYS.has(key)) {
    if (req.method === 'GET') {
      const row = selectDoc.get(key) as DocRow | undefined
      if (!row) throw new HttpError(404, 'not_found', 'Nothing stored yet')
      send(res, 200, docJson(row))
      return
    }
    if (req.method === 'PUT') {
      await putDoc(key, req, res)
      return
    }
  }
  throw new HttpError(404, 'not_found', `No ${req.method} ${pathname}`)
}

const server = createServer((req, res) => {
  handle(req, res).catch((err: unknown) => {
    const known = err instanceof HttpError
    if (!known) console.error(`[${APP_NAME}] unhandled error`, err)
    if (res.headersSent) {
      res.destroy()
      return
    }
    const { status, code, message } = known
      ? err
      : { status: 500, code: 'internal_error', message: 'Internal error' }
    if (status === 413) {
      // Answer, then drop the connection instead of draining the rest of the body.
      res.setHeader('Connection', 'close')
      res.once('finish', () => req.destroy())
    }
    send(res, status, JSON.stringify({ error: code, message }))
  })
})

server.listen(PORT, HOST, () => {
  const { port } = server.address() as AddressInfo
  console.log(`[${APP_NAME}] listening on http://${HOST}:${port} (db: ${DB_PATH})`)
})

function shutdown(signal: string): void {
  console.log(`[${APP_NAME}] ${signal} received, shutting down`)
  server.close(() => {
    db.close()
    process.exit(0)
  })
  setTimeout(() => process.exit(0), 3000).unref()
}
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

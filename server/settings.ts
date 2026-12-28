/** Settings of one person: accent colour and language, on all devices. */
import type { DatabaseSync } from 'node:sqlite'
import type { Locale, UserSettings } from '../shared/base.ts'

/** Every setting with its check. The values repeat shared/ (see ./index.ts why), a test compares them. */
const VALID: { [K in keyof UserSettings]: (value: unknown) => boolean } = {
  accentColor: (v) => v === null || (typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v)),
  language: (v) => v === 'de' || v === 'en',
}

export function createSettings(db: DatabaseSync) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS user_settings (' +
      'user TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (user, key))',
  )
  const select = db.prepare('SELECT key, value FROM user_settings WHERE user = ?')
  const remove = db.prepare('DELETE FROM user_settings WHERE user = ? AND key = ?')
  const store = db.prepare(
    `INSERT INTO user_settings (user, key, value) VALUES (?, ?, ?)
     ON CONFLICT (user, key) DO UPDATE SET value = excluded.value`,
  )

  return {
    read(user: string): UserSettings {
      const rows = select.all(user) as { key: string; value: string }[]
      const stored = Object.fromEntries(rows.map((row) => [row.key, row.value]))
      return {
        accentColor: stored.accentColor ?? null,
        language: (stored.language as Locale | undefined) ?? 'de',
      }
    },

    /** Stores all or nothing. Returns the name of a setting that is not valid. */
    change(user: string, changes: Record<string, unknown>): string | null {
      const entries = Object.entries(changes)
      const invalid = entries.find(
        ([key, value]) => !Object.hasOwn(VALID, key) || !VALID[key as keyof UserSettings](value),
      )
      if (invalid) return invalid[0]
      for (const [key, value] of entries) {
        // Null goes back to the standard.
        if (value === null) remove.run(user, key)
        else store.run(user, key, value as string)
      }
      return null
    },
  }
}

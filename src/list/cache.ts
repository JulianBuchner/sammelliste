/**
 * The list in the browser: it opens at once, and without a connection. The first three keys are those
 * of the app before its redesign, without the prefix of the other settings, so nothing gets lost.
 */
import type { Entry } from '@shared/types'

const KEYS = {
  entries: 'sammellisteEntries',
  rev: 'sammellisteRev',
  /** "1" = there is something the server does not have. */
  pending: 'sammellistePending',
  /** The entries of the last exchange with the server. */
  base: 'sammellisteBase',
}

export interface ListState {
  entries: Entry[]
  /** What the server had at the last exchange; null = not known. */
  base: Entry[] | null
  rev: number
}

function readEntries(key: string): Entry[] | null {
  const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
  return Array.isArray(parsed) ? (parsed as Entry[]) : null
}

/** Null when this device never had the list. */
export function readCache(): ListState | null {
  try {
    const entries = readEntries(KEYS.entries)
    if (!entries) return null
    const pending = localStorage.getItem(KEYS.pending) === '1'
    return {
      entries,
      base: readEntries(KEYS.base) ?? (pending ? null : entries),
      rev: Number(localStorage.getItem(KEYS.rev)) || 0,
    }
  } catch (err) {
    console.error('The stored list is not readable', err)
    return null
  }
}

export function writeCache({ entries, base, rev }: ListState, pending: boolean): void {
  try {
    localStorage.setItem(KEYS.entries, JSON.stringify(entries))
    localStorage.setItem(KEYS.rev, String(rev))
    localStorage.setItem(KEYS.pending, pending ? '1' : '0')
    if (base) localStorage.setItem(KEYS.base, JSON.stringify(base))
    else localStorage.removeItem(KEYS.base)
  } catch (err) {
    console.error('The list could not be stored in the browser', err)
  }
}

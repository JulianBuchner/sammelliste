/**
 * Brings the list of this device together with the one on the server. `base` is what both had at the
 * last exchange, so it shows who changed what:
 *
 * - an entry changed on one side only takes that side, changed on both sides this device wins, field
 *   by field (a new name here and a new state there both stay)
 * - deleted on one side: gone, unless the other side changed it meanwhile
 * - new on either side: stays
 *
 * Without a base nobody knows what was deleted, so everything stays and this device wins.
 */
import type { Entry } from '@shared/types'

const byId = (entries: Entry[]) => new Map(entries.map((entry) => [entry.id, entry]))

export const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function mergeEntry(base: Entry | undefined, local: Entry, server: Entry): Entry {
  if (!base) return { ...server, ...local }
  const merged = { ...server }
  if (local.name !== base.name) merged.name = local.name
  if (local.state !== base.state) merged.state = local.state
  return merged
}

export function mergeLists(base: Entry[] | null, local: Entry[], server: Entry[]): Entry[] {
  const inBase = byId(base ?? [])
  const inLocal = byId(local)
  const inServer = byId(server)

  const merged: Entry[] = []
  for (const entry of server) {
    const before = inBase.get(entry.id)
    const own = inLocal.get(entry.id)
    if (own) merged.push(mergeEntry(before, own, entry))
    else if (!before || !sameJson(before, entry)) merged.push(entry)
  }

  // What only this device has goes behind the entry that comes before it here.
  local.forEach((entry, index) => {
    if (inServer.has(entry.id)) return
    const before = inBase.get(entry.id)
    if (before && sameJson(before, entry)) return
    let place = 0
    for (let i = index - 1; i >= 0 && !place; i--) {
      place = merged.findIndex((other) => other.id === local[i]!.id) + 1
    }
    merged.splice(place, 0, entry)
  })
  return merged
}

/** Contract between backend and frontend: the types of this app. */
export * from './base.ts'

/** Open, nobody at home, done. The stored words are older than their names in the interface. */
export const STATES = ['grey', 'yellow', 'green'] as const
export type EntryState = (typeof STATES)[number]

/** One line of the list, stored like this since the first version of the app. */
export interface Entry {
  /** Time of creation in ms. */
  id: number
  name: string
  state: EntryState
}

/** The whole list is one document. `rev` counts its changes, 0 = nothing stored yet. */
export interface ListDoc {
  data: Entry[]
  rev: number
}

export const LIMITS = { name: 200 } as const

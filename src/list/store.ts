/**
 * The list. Every change shows at once, is stored in the browser and goes to the server a moment
 * later. Without a connection it waits there and goes out as soon as there is one. If another device
 * was faster, both states are merged (./merge.ts).
 */
import { defineStore } from 'pinia'
import { STATES, type Entry, type EntryState, type ListDoc } from '@shared/types'
import { api, ApiError, errorMessage } from '@/api/client'
import { t } from '@/i18n'
import { useUiStore } from '@/stores/ui'
import { readCache, writeCache, type ListState } from './cache'
import { mergeLists, sameJson } from './merge'

/** Several quick taps go out together. */
const SEND_DELAY_MS = 800
/** While something is not sent. */
const RETRY_MS = 30_000
/** Somebody else can be faster once, hardly several times in a row. */
const MAX_TRIES = 5

const DOC = '/docs/entries'

/** An unknown state counts as open. */
export const stateOf = (entry: Entry): EntryState =>
  STATES.includes(entry.state) ? entry.state : 'grey'

let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | null = null
let again = false

export const useListStore = defineStore('list', {
  state: () => {
    const cached = readCache()
    return {
      ...(cached ?? ({ entries: [], base: null, rev: 0 } as ListState)),
      /** There is a list to show, from the browser or from the server. */
      known: cached !== null,
      /** Why the last exchange with the server failed. */
      failure: null as unknown,
    }
  },

  getters: {
    /** Changes the server does not have yet. */
    unsent: (state) => !sameJson(state.entries, state.base ?? []),
    error: (state) => (state.failure ? errorMessage(state.failure) : null),
  },

  actions: {
    /** Call once. Returns the clean-up. */
    start(): () => void {
      // When leaving only to send. What does not make it goes out at the next start.
      const now = () => {
        if (document.visibilityState === 'visible' || this.unsent) void this.sync()
      }
      document.addEventListener('visibilitychange', now)
      window.addEventListener('online', now)
      now()
      return () => {
        document.removeEventListener('visibilitychange', now)
        window.removeEventListener('online', now)
        clearTimeout(timer)
      }
    },

    /* ---- Changes ---- */

    /** Open → nobody at home → done → open. */
    cycle(id: number) {
      const entry = this.entries.find((e) => e.id === id)
      if (!entry) return
      const state = STATES[(STATES.indexOf(stateOf(entry)) + 1) % STATES.length]!
      this.replace({ ...entry, state })
    },

    /** Another device may have deleted the entry while its form was open: then it comes back. */
    rename(entry: Entry, name: string) {
      const now = this.entries.find((e) => e.id === entry.id)
      if (now) this.replace({ ...now, name })
      else this.change([...this.entries, { ...entry, name }])
    },

    replace(entry: Entry) {
      this.change(this.entries.map((e) => (e.id === entry.id ? entry : e)))
    },

    add(name: string): Entry {
      let id = Date.now()
      while (this.entries.some((e) => e.id === id)) id++
      const entry: Entry = { id, name, state: 'grey' }
      this.change([...this.entries, entry])
      return entry
    },

    /** Returns the way back, to the place where the entry was. */
    remove(id: number): () => void {
      const index = this.entries.findIndex((e) => e.id === id)
      if (index < 0) return () => undefined
      const entry = this.entries[index]!
      const before = this.entries[index - 1]?.id
      this.change(this.entries.filter((e) => e.id !== id))
      return () => {
        if (this.entries.some((e) => e.id === id)) return
        const place = this.entries.findIndex((e) => e.id === before) + 1
        this.change(this.entries.toSpliced(place || index, 0, entry))
      }
    },

    /** Always a new array with new entries: `base` shares the old ones. */
    change(entries: Entry[]) {
      this.entries = entries
      this.store()
      this.syncIn(SEND_DELAY_MS)
    },

    store() {
      writeCache(this, this.unsent)
    },

    /* ---- Exchange with the server ---- */

    syncIn(ms: number) {
      clearTimeout(timer)
      timer = setTimeout(() => void this.sync(), ms)
    },

    /** Sends what is new here and fetches what is new there. One at a time. */
    sync(): Promise<void> {
      clearTimeout(timer)
      if (running) {
        again = true
        return running
      }
      running = this.exchange().finally(() => {
        running = null
        if (again) {
          again = false
          void this.sync()
        } else if (this.unsent) {
          this.syncIn(this.failure ? RETRY_MS : SEND_DELAY_MS)
        }
      })
      return running
    },

    async exchange() {
      const hadFailed = !!this.failure
      try {
        if (!this.unsent || !this.base) await this.fetchList()
        for (let tries = 0; this.unsent; tries++) {
          if (await this.sendList()) break
          if (tries === MAX_TRIES) throw new ApiError(409, 'conflict')
          await this.fetchList()
        }
        this.failure = null
      } catch (err) {
        this.failure = err
        // No connection is normal on the way and has its own sign. Anything else needs a word.
        const quiet = err instanceof ApiError && ['network', 'unauthorized'].includes(err.code)
        if (!quiet && !hadFailed && this.known) {
          useUiStore().toast(t('list.notSent', { reason: errorMessage(err) }), { kind: 'error' })
        }
      }
    },

    async fetchList() {
      let doc: ListDoc
      try {
        doc = await api.get<ListDoc>(DOC)
      } catch (err) {
        if (!(err instanceof ApiError && err.isNotFound)) throw err
        // Nothing there yet, or no longer: what this device has goes up.
        doc = { data: [], rev: 0 }
        this.base = null
      }
      const server = Array.isArray(doc.data) ? doc.data : []
      // Changes of the app before the redesign: the same rev means that the server had this state.
      const base = this.base ?? (doc.rev && doc.rev === this.rev ? server : null)
      const merged = mergeLists(base, this.entries, server)
      const news = this.unsent && !sameJson(merged, this.entries)
      const same = sameJson([merged, server, doc.rev], [this.entries, this.base, this.rev])
      this.known = true
      if (same) return
      this.entries = merged
      this.base = server
      this.rev = doc.rev
      this.store()
      if (news) useUiStore().toast(t('list.merged'))
    },

    /** False = another device was faster. */
    async sendList(): Promise<boolean> {
      const sent = this.entries
      try {
        const { rev } = await api.put<{ rev: number }>(DOC, { data: sent, rev: this.rev })
        this.rev = rev
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) return false
        throw err
      }
      this.base = sent
      this.store()
      return true
    },
  },
})

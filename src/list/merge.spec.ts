import { describe, expect, it } from 'vitest'
import type { Entry, EntryState } from '@shared/types'
import { mergeLists } from './merge'

const entry = (id: number, state: EntryState = 'grey', name = `Haus ${id}`): Entry => ({
  id,
  name,
  state,
})
const [a, b, c] = [entry(1), entry(2), entry(3)]

describe('merging two devices', () => {
  it('keeps changes of different entries', () => {
    const merged = mergeLists([a, b], [entry(1, 'green'), b], [a, entry(2, 'yellow')])
    expect(merged).toEqual([entry(1, 'green'), entry(2, 'yellow')])
  })

  it('keeps a new name and a new state of the same entry', () => {
    const merged = mergeLists([a], [entry(1, 'grey', 'Neuer Name')], [entry(1, 'green')])
    expect(merged).toEqual([entry(1, 'green', 'Neuer Name')])
  })

  it('takes this device where both changed the same', () => {
    expect(mergeLists([a], [entry(1, 'yellow')], [entry(1, 'green')])).toEqual([entry(1, 'yellow')])
  })

  it('takes the server where nothing changed here', () => {
    expect(mergeLists([a, b], [a, b], [entry(2, 'green'), c])).toEqual([entry(2, 'green'), c])
  })

  it('deletes on both sides', () => {
    expect(mergeLists([a, b, c], [a, c], [a, b])).toEqual([a])
  })

  it('keeps what was deleted on one side and changed on the other', () => {
    expect(mergeLists([a, b], [b], [entry(1, 'green'), b])).toEqual([entry(1, 'green'), b])
    expect(mergeLists([a, b], [entry(1, 'green'), b], [b])).toEqual([entry(1, 'green'), b])
  })

  it('keeps new entries of both sides, each in its place', () => {
    expect(mergeLists([a], [a, entry(10)], [a, entry(11)])).toEqual([a, entry(10), entry(11)])
    // Taken back in the middle after the deletion was sent already.
    expect(mergeLists([a, c], [a, b, c], [a, c, entry(11)])).toEqual([a, b, c, entry(11)])
    expect(mergeLists([b], [a, b], [b, c])).toEqual([a, b, c])
  })

  it('loses nothing when the common state is not known', () => {
    const merged = mergeLists(null, [entry(1, 'green'), c], [a, b])
    expect(merged).toEqual([entry(1, 'green'), c, b])
  })

  it('keeps fields it does not know', () => {
    const more = { ...a, note: 'x' } as Entry
    expect(mergeLists([more], [{ ...more, state: 'green' }], [more])).toEqual([
      { ...more, state: 'green' },
    ])
  })
})

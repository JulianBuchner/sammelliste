import type { appDe } from './de'
import { sharedEn } from './shared.en'

/** Texts of this app in English, same keys and order as ./de.ts. */
export const appEn: Record<keyof typeof appDe, string> = {
  'state.grey': 'Open',
  'state.yellow': 'No answer',
  'state.green': 'Done',

  'list.show': 'Show',
  'list.progress': '{done} of {total} done',
  'list.progressLabel': 'Entries done',
  'list.label': 'Entries',
  'list.add': 'New',
  'list.new': 'New entry',
  'list.edit': 'Edit entry',
  'list.editNamed': 'Edit {name}',
  'list.name': 'Name',
  'list.namePlaceholder': 'e.g. street and number',
  'list.deleted': '“{name}” deleted',
  'list.empty': 'No entries yet',
  'list.emptyText': 'Add the first one. Tap it later to change its status.',
  'list.noneInState': 'No entry here right now',
  'list.showAll': 'Show all',

  'list.offline': 'Server not reachable, last known state',
  'list.unsent': 'Not sent yet, stored on this device',
  'list.notSent': 'Not stored on the server yet: {reason}',
  'list.merged': 'Took over changes from another device',
}

export const en = { ...sharedEn, ...appEn }

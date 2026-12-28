import { sharedDe } from './shared.de'

/**
 * Texts of this app in German. `{name}` is a value, `.one` / `.other` are the two forms of `tn()`. A
 * key of ./shared.de.ts can be set again here if the app needs another word.
 */
export const appDe = {
  'state.grey': 'Offen',
  'state.yellow': 'Niemand da',
  'state.green': 'Erledigt',

  'list.show': 'Anzeigen',
  'list.progress': '{done} von {total} erledigt',
  'list.progressLabel': 'Erledigte Einträge',
  'list.label': 'Einträge',
  'list.add': 'Neu',
  'list.new': 'Neuer Eintrag',
  'list.edit': 'Eintrag bearbeiten',
  'list.editNamed': '{name} bearbeiten',
  'list.name': 'Name',
  'list.namePlaceholder': 'z. B. Straße und Hausnummer',
  'list.deleted': '„{name}“ gelöscht',
  'list.empty': 'Noch keine Einträge',
  'list.emptyText': 'Lege den ersten an. Antippen ändert später seinen Status.',
  'list.noneInState': 'Hier ist gerade kein Eintrag',
  'list.showAll': 'Alle anzeigen',

  'list.offline': 'Server nicht erreichbar, letzter bekannter Stand',
  'list.unsent': 'Noch nicht gesendet, auf diesem Gerät gespeichert',
  'list.notSent': 'Noch nicht am Server gespeichert: {reason}',
  'list.merged': 'Änderungen von einem anderen Gerät übernommen',
}

export const de = { ...sharedDe, ...appDe }

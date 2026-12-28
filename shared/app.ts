/**
 * Identity of this app. Also only of this app: the mark (src/mark.ts), the standard accent
 * (src/styles/accent.css), the texts (src/i18n/de.ts, en.ts), the page (src/routes.ts).
 */
export const APP = {
  /** Name in the header and the browser tab. */
  name: 'Sammelliste',
  /** Technical name: log lines, `GET /health`, database file. */
  slug: 'sammelliste',
  /** Prefix of all localStorage keys; the apps share one origin behind the hub. */
  storagePrefix: 'sammelliste.',
  /** Port of the dev API without PORT in the environment (production: 3300). */
  port: 5300,
  /** Hub group that may use the app. */
  group: 'admin',
} as const

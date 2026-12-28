import type { IconNode } from './components/ui/icons'

/**
 * The mark of this app, drawn once and used in the app and in the browser tab. 24 px grid, 2 px line,
 * like the icons (src/components/ui/icons.ts). After a change run `npm run favicon`.
 */
export const APP_MARK: IconNode[] = [
  { tag: 'path', attrs: { d: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01' } },
]

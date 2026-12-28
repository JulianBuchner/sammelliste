/**
 * The production build: vite.config.ts, which all apps share, plus the service worker of this app
 * (src/serviceWorker.ts). The hub's deploy sets no BASE_PATH, so its path is the default here.
 */
import { defineConfig, mergeConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

process.env.BASE_PATH ??= '/sammelliste/'
const { default: shared } = await import('../vite.config.ts')

export default defineConfig((env) =>
  mergeConfig(shared(env), {
    plugins: [
      VitePWA({
        injectRegister: false,
        manifest: false,
        workbox: {
          // A new version takes over at once. Without these it waits until every tab is closed.
          skipWaiting: true,
          clientsClaim: true,
          // All that is needed to open: fonts only with the letters the app uses.
          globPatterns: ['**/*.{js,css,html,svg}', '**/*-latin-*.woff2'],
          // The list itself never comes from this cache.
          navigateFallbackDenylist: [/\/api\//],
        },
      }),
    ],
  }),
)

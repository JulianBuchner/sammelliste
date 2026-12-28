# Sammelliste

A list for collecting from door to door: a tap takes an entry from _Offen_ to _Niemand da_ to
_Erledigt_. Vue 3 one-pager with a small backend (`node:http` + `node:sqlite`, no dependencies),
behind the hub ([Home-Dashboard](https://github.com/JulianBuchner/Home-Dashboard)) under
`/sammelliste/`.

Design and shared parts come from [App-Design](https://github.com/JulianBuchner/App-Design); the rules
are in its `DESIGN.md`. `app-design.json` says which parts and from which commit. Change a shared part
there and bring it over with the skill `app-design`, not only here.

```bash
npm ci
cp .env.example .env   # then set DB_PATH
npm run dev            # API on 127.0.0.1:5300, UI on http://127.0.0.1:5301
```

Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## How it works

- **Data:** the whole list is one document with a revision number (`GET|PUT /docs/entries`,
  `server/index.ts`). The states are stored as `grey`, `yellow` and `green`.
- **Without a connection:** every change is stored in the browser first and sent a moment later. What
  could not be sent goes out as soon as the server can be reached (`src/list/store.ts`).
- **Several devices:** if another one was faster, the server answers 409 and the app merges both
  states entry by entry (`src/list/merge.ts`).
- **Opens offline:** a service worker keeps the app itself in the browser (`src/serviceWorker.ts`).
  `npm run dev` has none. To try it: `npm run build && npm run preview`, then
  <http://127.0.0.1:5301/sammelliste/> (needs `npm run server`).
- **Settings:** accent and language belong to the person (`server/settings.ts`).

## Good to know

- The hub's deploy copies only `dist`, `server` and `package.json`. So `server/` must not import
  anything from `shared/` except types.
- `npm run build` uses `scripts/build.config.ts` (path `/sammelliste/`, service worker) and not
  `vite.config.ts`, which all apps share.
- The localStorage keys `sammelliste…` without a dot are those of the app before its redesign. They
  stay, so changes that were not sent before an update are not lost.

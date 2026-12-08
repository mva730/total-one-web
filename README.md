# TotalOne Web (PWA)

Web port of the TotalOne football totals client. Stack: **Vite + React + TypeScript**, installable as a PWA — no App Store / Google Play.

## Why React (not Vue)

The previous client was React Native with the same domain layer (hooks, Zustand, axios services). React keeps that logic portable; Vue would force a second rewrite of the domain.

## Scripts

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build + service worker
npm run preview  # serve dist/
```

## Config

Copy `.env.example` → `.env`:

```
VITE_API_HOST=https://mva730.fvds.ru
```

## Architecture

- `src/services`, `src/hooks`, `src/contexts`, `src/utils`, `src/stores` — domain ported from the RN app with web adapters (`localStorage`, `visibilitychange`, `navigator.onLine`)
- `src/pages`, `src/components` — web UI (CSS modules)
- PWA via `vite-plugin-pwa` (manifest + Workbox)

## Deploy

Any static host works (Cloudflare Pages, Netlify, nginx). Point the host at `dist/` after `npm run build`. HTTPS is required for installable PWA on mobile.

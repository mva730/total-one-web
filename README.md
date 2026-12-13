# TotalOne Web (PWA)

Web port of the TotalOne football totals client. Stack: **Vite + React + TypeScript**, installable as a PWA — no App Store / Google Play.

## Why React (not Vue)

The previous client was React Native with the same domain layer (hooks, Zustand, axios services). React keeps that logic portable; Vue would force a second rewrite of the domain.

## Scripts

```sh
yarn install
yarn dev      # http://localhost:5173
yarn build    # typecheck + production build + service worker
yarn preview  # serve dist/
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

## Deploy on mva730.fvds.ru

PWA lives at **`/web/`** so the existing iOS client keeps using API on the same host (`/fixtures`, `/health`, `/logos`) unchanged.

On the VPS (repos as siblings: `total-one-web` + `total-one-server`):

```sh
cd ~/total-one-server && git pull

cd ~/total-one-web
git pull
yarn install --frozen-lockfile
yarn deploy:local-copy

cd ~/total-one-server
docker compose exec nginx nginx -t
docker compose up -d --force-recreate nginx
```

`--force-recreate` is required after pulling nginx config or replacing `public/web`:
a plain reload keeps the old bind-mount inode if the file/dir was replaced by git/rsync.

App: https://mva730.fvds.ru/web/  
Local: http://localhost:5173/web/

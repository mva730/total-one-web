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

yarn format        # prettier: табы, одинарные кавычки (правила репозитория)
yarn format:check  # проверка форматирования без записи
yarn lint          # oxlint (curly, eqeqeq, react-hooks)
yarn typecheck     # tsc -b по приложению
yarn typecheck:e2e # tsc по e2e-тестам

yarn test:e2e        # Playwright на localhost:5173, браузер открывается (headed)
yarn test:e2e:report # открыть отчёт
yarn verify          # lint + typecheck + e2e — перед push
```

## Форматирование кода

Правила — в `.agents/skills/wz-autotest-writing/rules.md`; в репозитории их
держат Prettier (табы шириной 2, одинарные кавычки, один перевод строки в
конце файла) и oxlint (фигурные скобки у всех блоков, строгое равенство).

Пустая строка вокруг управляющих конструкций проверяется вручную: такого
правила в oxlint нет, а ESLint не заводится из-за TypeScript 7
(typescript-eslint его пока не поддерживает).

## E2E

Тесты лежат в `e2e/` и гоняются **только локально, перед push**: на сервере их
запускать нельзя. Браузер открывается на экране (headed), dev-сервер
`localhost:5173` Playwright поднимает сам.

```
e2e/
├── common/constants/          data-testid (переэкспорт из src/shared)
├── components/ui/contexts/    контексты сценариев (TourContext)
├── components/ui/pages/       page object'ы (BasePage → Matches/Match/Tour/Menu)
└── tests/e2e/<домен>/         позитивные и негативные тесты
```

`data-testid` объявлены в `src/shared/constants/testids.ts` — один источник
для приложения и тестов.

Правила написания автотестов и порядок работы — в
`.agents/skills/autotest-writing/` ([SKILL.md](.agents/skills/autotest-writing/SKILL.md),
[rules.md](.agents/skills/autotest-writing/rules.md)).

## Config

Copy `.env.example` → `.env`:

```
VITE_API_HOST=https://totalone.pro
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

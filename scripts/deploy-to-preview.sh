#!/usr/bin/env bash
# Build TotalOne PWA for the preview slot (mva730.fvds.ru/web) and copy it
# into the server's separate preview directory (not the production one).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SERVER_WEB="${TOTAL_ONE_SERVER_WEB_PREVIEW:-$ROOT/../total-one-server/public/web-preview}"

cd "$ROOT"

echo "→ Building preview PWA with base /web/…"
VITE_BASE_PATH=/web/ yarn build

if [[ ! -f "$ROOT/dist/index.html" ]]; then
  echo "✗ Build failed: dist/index.html missing" >&2
  exit 1
fi

if ! grep -q '/web/assets/' "$ROOT/dist/index.html"; then
  echo "✗ Build has no /web/ base — check VITE_BASE_PATH" >&2
  exit 1
fi

echo "→ Syncing dist → $SERVER_WEB"
mkdir -p "$SERVER_WEB"

if command -v rsync >/dev/null 2>&1; then
  rsync -a --delete \
    --exclude '.gitkeep' \
    "$ROOT/dist/" "$SERVER_WEB/"
else
  find "$SERVER_WEB" -mindepth 1 ! -name '.gitkeep' -exec rm -rf {} +
  cp -R "$ROOT/dist/." "$SERVER_WEB/"
fi

echo "→ Copied files:"
ls -la "$SERVER_WEB" | head -20
echo "✓ Preview base: $(grep -o '/web/assets/[^\"]*' "$SERVER_WEB/index.html" | head -1)"

echo "✓ Done. Recreate nginx so the new bind mount is visible:"
echo "  cd ~/total-one-server && docker compose exec nginx nginx -t && docker compose up -d --force-recreate nginx"

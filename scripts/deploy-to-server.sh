#!/usr/bin/env bash
# Build TotalOne web and copy dist into sibling total-one-server/public/web
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SERVER_WEB="${TOTAL_ONE_SERVER_WEB:-$ROOT/../total-one-server/public/web}"

cd "$ROOT"

# E2E на сервере не запускаем: тесты гоняются только локально перед push
# (`yarn test:e2e`, браузер открывается на экране).

echo "→ Building PWA…"
yarn build

if [[ ! -f "$ROOT/dist/index.html" ]]; then
  echo "✗ Build failed: dist/index.html missing" >&2
  exit 1
fi

echo "→ Syncing dist → $SERVER_WEB"
mkdir -p "$SERVER_WEB"

# Prefer rsync when available; otherwise wipe + cp (no rsync on some VPS images).
if command -v rsync >/dev/null 2>&1; then
  rsync -a --delete \
    --exclude '.gitkeep' \
    "$ROOT/dist/" "$SERVER_WEB/"
else
  # Keep .gitkeep if present; remove everything else, then copy dist.
  find "$SERVER_WEB" -mindepth 1 ! -name '.gitkeep' -exec rm -rf {} +
  cp -R "$ROOT/dist/." "$SERVER_WEB/"
fi

echo "→ Copied files:"
ls -la "$SERVER_WEB" | head -20
echo "✓ index.html theme class: $(grep -o 'class=\"theme-[^\"]*\"' "$SERVER_WEB/index.html" | head -1)"

echo "✓ Done. Recreate nginx on the VPS (a plain reload keeps old bind-mount inodes):"
echo "  cd ~/total-one-server && docker compose exec nginx nginx -t && docker compose up -d --force-recreate nginx"

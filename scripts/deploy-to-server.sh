#!/usr/bin/env bash
# Build TotalOne web and copy dist into sibling total-one-server/public/web
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SERVER_WEB="${TOTAL_ONE_SERVER_WEB:-$ROOT/../total-one-server/public/web}"

cd "$ROOT"

echo "→ Building PWA…"
npm run build

echo "→ Syncing dist → $SERVER_WEB"
mkdir -p "$SERVER_WEB"
rsync -a --delete \
  --exclude '.gitkeep' \
  "$ROOT/dist/" "$SERVER_WEB/"

echo "✓ Done. On the VPS reload nginx, e.g.:"
echo "  cd ~/Projects/total-one-server && docker compose exec nginx nginx -s reload"
echo "  # or: docker compose restart nginx"

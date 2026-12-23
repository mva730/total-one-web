#!/usr/bin/env bash
# Hit express apiLimiter on /fixtures (200 / 2 min per IP) until 429.
set -euo pipefail

HOST="${1:-https://mva730.fvds.ru}"
N="${2:-250}"

# /fixtures/light не кэшируется в nginx (локация /fixtures/ с proxy_cache_bypass 1),
# поэтому каждый запрос доходит до express apiLimiter. by-dates кэшируется на
# 15 секунд и для проверки лимитов не годится.
# Дата валидная: цель — дойти до лимитера, а не получить 400 от валидации.
TODAY="$(date -u +%Y-%m-%d)"
URL="${HOST}/fixtures/light?date=${TODAY}"

echo "GET ${URL}  x$N"
echo "Expect 429 from nginx (~8r/s fixtures) or express (~200/2m per worker)"
echo "After nginx limit_req deploy, burst dies fast — many 429 before express"

ok=0
limited=0
other=0

for i in $(seq 1 "$N"); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$URL" || echo "000")
  case "$code" in
    200) ok=$((ok + 1)) ;;
    429) limited=$((limited + 1)); echo "#$i → 429"; break ;;
    *) other=$((other + 1)); echo "#$i → $code" ;;
  esac
  if (( i % 50 == 0 )); then
    echo "#$i … 200=$ok 429=$limited other=$other"
  fi
done

echo "done: 200=$ok 429=$limited other=$other"
if (( limited == 0 )); then
  echo "No 429. On server: pm2 show <app> | grep NODE_ENV"
  exit 1
fi

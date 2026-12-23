#!/usr/bin/env bash
# Hit express apiLimiter on /fixtures (200 / 2 min per IP) until 429.
set -euo pipefail

HOST="${1:-https://mva730.fvds.ru}"
N="${2:-250}"

# /fixtures/by-dates кэшируется в nginx на 15 секунд, а ключ кэша включает полный
# URI ($request_uri). Уникальный &n= делает каждый запрос промахом, поэтому все
# они доходят до express apiLimiter, а не отдаются из кэша.
TODAY="$(date -u +%Y-%m-%d)"
URL="${HOST}/fixtures/by-dates?dates=${TODAY}&version=3"

echo "GET ${URL}&n=…  x$N"
echo "Expect 429 from nginx (~8r/s fixtures) or express (~200/2m per worker)"
echo "After nginx limit_req deploy, burst dies fast — many 429 before express"

ok=0
limited=0
other=0

for i in $(seq 1 "$N"); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "${URL}&n=${i}" || echo "000")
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

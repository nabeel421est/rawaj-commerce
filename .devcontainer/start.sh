#!/usr/bin/env bash
# Starts the store and the background worker each time the codespace starts.
cd "$(dirname "$0")/.."
[ -f .env ] || exit 0
set -a; . ./.env; set +a
mkdir -p .logs
pkill -f "next start" 2>/dev/null; pkill -f "worker/index.ts" 2>/dev/null
nohup npx next start -p 3000 > .logs/web.log 2>&1 &
nohup npx tsx worker/index.ts > .logs/worker.log 2>&1 &
echo "store starting on port 3000 (logs in .logs/)"

#!/bin/sh
# Apply pending migrations, upsert reference data (never overwrites admin edits), then start the worker.
set -e
npx prisma migrate deploy
npx tsx prisma/seed.ts
exec npx tsx worker/index.ts

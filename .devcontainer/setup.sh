#!/usr/bin/env bash
# One-time setup of a preview store inside GitHub Codespaces (runs on codespace creation).
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -n "${CODESPACE_NAME:-}" ]; then
  APP_URL="https://${CODESPACE_NAME}-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
else
  APP_URL="http://localhost:3000"
fi

if [ ! -f .env ]; then
  ADMIN_PASSWORD="Rw$(openssl rand -hex 6)9"
  cat > .env <<ENV
DATABASE_URL=postgresql://rawaj:rawaj@postgres:5432/rawaj
REDIS_URL=redis://redis:6379
APP_URL=${APP_URL}
AUTH_SECRET=$(openssl rand -base64 48 | tr -d '\n')
ENCRYPTION_KEY=$(openssl rand -hex 32)
SEED_ADMIN_EMAIL=admin@rawaj.local
SEED_ADMIN_PASSWORD=${ADMIN_PASSWORD}
SEED_SANDBOX=true
ENV
fi
set -a; . ./.env; set +a

npm ci
for i in $(seq 1 30); do npx prisma migrate deploy && break; echo "waiting for postgres…"; sleep 2; done
npx tsx prisma/seed.ts
npx tsx scripts/demo-import.ts
npm run build

cat > .devcontainer/WELCOME.txt <<TXT

==================== رواج · Rawaj preview ====================
 المتجر / Store:         ${APP_URL}/ar
 لوحة التحكم / Admin:    ${APP_URL}/admin
 البريد / Email:         ${SEED_ADMIN_EMAIL}
 كلمة المرور / Password: ${SEED_ADMIN_PASSWORD}
 المنتجات الحالية تجريبية [DEMO] فقط — اربط مورداً حقيقياً من لوحة التحكم.
===============================================================
TXT
cat .devcontainer/WELCOME.txt

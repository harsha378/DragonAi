#!/bin/sh
set -e
# Apply migrations, switch SQLite to WAL (many readers + a writer), then start Next.js.
npx prisma migrate deploy
echo 'PRAGMA journal_mode=WAL;' | npx prisma db execute --stdin --url "$DATABASE_URL" >/dev/null 2>&1 || true
exec npx next start -p "${PORT:-3000}"

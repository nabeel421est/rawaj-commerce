#!/bin/sh
# Compressed PostgreSQL dump with retention. Works inside the compose "backup" service or on any host
# with pg_dump and the PG* environment variables set (PGHOST, PGUSER, PGPASSWORD, PGDATABASE).
# Restore:  gunzip -c backups/rawaj-YYYYmmdd-HHMM.sql.gz | psql "$DATABASE_URL"
set -eu
DIR="${BACKUP_DIR:-/backups}"
KEEP="${BACKUP_KEEP_DAYS:-14}"
mkdir -p "$DIR"
FILE="$DIR/${PGDATABASE:-rawaj}-$(date -u +%Y%m%d-%H%M).sql.gz"
pg_dump --no-owner --no-privileges | gzip -9 > "$FILE.tmp"
mv "$FILE.tmp" "$FILE"
# Retention: remove dumps older than KEEP days (only *.sql.gz inside the backup directory)
find "$DIR" -maxdepth 1 -type f -name '*.sql.gz' -mtime +"$KEEP" -exec rm -f {} \;
echo "[backup] wrote $FILE ($(du -h "$FILE" | cut -f1)); kept last $KEEP days"

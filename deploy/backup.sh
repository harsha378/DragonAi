#!/bin/bash
# Nightly: consistent SQLite snapshot + uploads -> S3. Run as root by cron.
set -euo pipefail
: "${BUCKET:?BUCKET not set}"
cd /opt/dragonai
STAMP=$(date -u +%Y-%m-%dT%H%M%SZ)
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
sqlite3 data/prod.db ".backup '$TMP/prod.db'"
gzip -9 "$TMP/prod.db"
aws s3 cp "$TMP/prod.db.gz" "s3://$BUCKET/db/prod-$STAMP.db.gz" --only-show-errors
[ -d data/uploads ] && tar -C data -czf "$TMP/uploads.tgz" uploads && aws s3 cp "$TMP/uploads.tgz" "s3://$BUCKET/uploads/uploads-$STAMP.tgz" --only-show-errors
echo "$STAMP backup ok"

#!/usr/bin/env bash
# Dumps the Postgres data from the running docker-compose "postgres" service
# to ./backups/. Run from the repo root: bash deployment/docker/backup-postgres.sh
set -euo pipefail

mkdir -p backups
file="backups/devsync-$(date +%Y%m%d-%H%M%S).sql.gz"

docker compose exec -T postgres pg_dump -U "${DATABASE_USER:-devsync}" "${DATABASE_NAME:-devsync}" | gzip > "$file"

echo "Backup written to $file"

# Keep the last 14 local backups.
cd backups && ls -1t devsync-*.sql.gz 2>/dev/null | tail -n +15 | xargs -r rm --

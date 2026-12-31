#!/bin/bash
# Usage: deploy/deploy.sh <server-ip>   (run from the repo root, in Git Bash / WSL / macOS / Linux)
# Ships the code over SSH (no git credentials on the server), then builds and restarts.
set -euo pipefail
HOST="${1:?usage: deploy/deploy.sh <server-ip>}"
SSH="ssh -o StrictHostKeyChecking=accept-new ubuntu@$HOST"

tar --exclude=node_modules --exclude=.next --exclude=.git --exclude='.env*' --exclude=uploads \
    --exclude='*.db' --exclude='*.db-journal' --exclude=desktop --exclude=e2e --exclude=infra \
    --exclude='*.mp4' --exclude='*.jpeg' --exclude=test-results --exclude=playwright-report \
    -czf - . | $SSH 'tar -xzf - -C /opt/dragonai'

# Production settings live only on the server. Copy yours once: scp deploy/.env.production ubuntu@IP:/opt/dragonai/.env
if [ -f deploy/.env.production ]; then
  scp deploy/.env.production "ubuntu@$HOST:/opt/dragonai/.env"
fi

$SSH 'cd /opt/dragonai && test -f .env || { echo "Missing /opt/dragonai/.env (see deploy/.env.production.example)"; exit 1; }
      docker compose up -d --build && docker image prune -f >/dev/null && docker compose ps'

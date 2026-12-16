#!/usr/bin/env bash
# Deploy the working tree to the production VPS and (re)build the stack.
# Usage: DEPLOY_HOST=user@server scripts/deploy-vps.sh [--no-build]
set -euo pipefail

# Set DEPLOY_HOST (e.g. deploy@203.0.113.10); KEY and DEST have defaults.
HOST="${DEPLOY_HOST:?Set DEPLOY_HOST=user@your-server}"
KEY="${DEPLOY_KEY:-$HOME/.ssh/id_ed25519}"
DEST="${DEPLOY_DEST:-/srv/athletevault}"

rsync -az --delete \
  -e "ssh -i $KEY" \
  --exclude ".git" \
  --exclude "node_modules" \
  --exclude ".next" \
  --exclude ".env" \
  --exclude ".env.local" \
  --exclude "certs" \
  --exclude "backups" \
  --exclude "archive" \
  --exclude "docs" \
  --exclude ".agents" \
  --exclude ".claude" \
  --exclude ".codex" \
  --exclude ".vscode" \
  ./ "$HOST:$DEST/"

if [ "${1:-}" != "--no-build" ]; then
  ssh -i "$KEY" "$HOST" "cd $DEST && docker compose -f compose.prod.yml up -d --build"
fi
echo "Deployed."

#!/usr/bin/env bash
# One-command Railway deploy for the Clinch API.
# Copies every set variable from api/.env (except PORT, which Railway sets)
# to the linked Railway service, then redeploys so the new values are used.
# Run from anywhere in Git Bash:  bash api/deploy-railway.sh
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v railway >/dev/null 2>&1; then
  echo "Railway CLI not found. Install it once, then run this again:"
  echo "  npm install -g @railway/cli"
  exit 1
fi

railway whoami >/dev/null 2>&1 || railway login
# First run only: pick the project, environment and the clinch service.
railway status >/dev/null 2>&1 || railway link

[ -f .env ] || { echo "api/.env not found"; exit 1; }

count=0
while IFS= read -r line || [ -n "$line" ]; do
  line=${line%$'\r'}
  case "$line" in ''|'#'*) continue ;; esac
  key=${line%%=*}
  value=${line#*=}
  [ "$key" = PORT ] && continue
  [ -z "$value" ] && continue
  # Values go through stdin so [ ] , and quotes need no shell escaping.
  printf '%s' "$value" | railway variable set "$key" --stdin --skip-deploys >/dev/null
  echo "set $key"
  count=$((count + 1))
done < .env

echo "$count variables set. Redeploying..."
railway redeploy -y
echo "Done. Watch the deploy log for: Clinch API on :<port>"

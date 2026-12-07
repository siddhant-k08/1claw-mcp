#!/usr/bin/env bash
# Grants the agent read access to exactly three secret paths.
# Run "npx @1claw/cli@0.63.6 login" first (this is your human login, not the agent key).
set -euo pipefail
cd "$(dirname "$0")/.."

read_env() { grep -E "^$1=" .env | cut -d= -f2- | tr -d "\"' \r"; }
VAULT_ID=$(read_env VAULT_ID)
AGENT_ID=$(read_env ONECLAW_AGENT_ID)
: "${VAULT_ID:?VAULT_ID is missing from .env}" "${AGENT_ID:?ONECLAW_AGENT_ID is missing from .env}"

for path in api-keys/openweather api-keys/gemini api-keys/jsonbin; do
  npx @1claw/cli@0.63.6 policy create -v "$VAULT_ID" \
    --principal-type agent --principal-id "$AGENT_ID" \
    --path "$path" --permissions read
done

echo "Check that no broader policy exists for this agent (for example ** or api-keys/*):"
npx @1claw/cli@0.63.6 policy list -v "$VAULT_ID"

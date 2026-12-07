const REQUIRED = ["ONECLAW_API_KEY", "ONECLAW_AGENT_ID", "VAULT_ID"];

export function loadEnv(env = process.env) {
  const missing = REQUIRED.filter((name) => !env[name]);
  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}. Copy .env.example to .env and fill it in.`);
  }
  return { apiKey: env.ONECLAW_API_KEY, agentId: env.ONECLAW_AGENT_ID, vaultId: env.VAULT_ID };
}

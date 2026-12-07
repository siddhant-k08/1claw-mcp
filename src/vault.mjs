import { createClient } from "@1claw/sdk";

const BASE_URL = "https://api.1claw.co";
const TTL_MS = 5 * 60 * 1000;
const seen = new Set();

/** Mask every secret value read so far. Run all outgoing text through this. */
export function redact(text) {
  let out = String(text);
  for (const secret of seen) {
    out = out.replaceAll(secret, "****").replaceAll(encodeURIComponent(secret), "****");
  }
  return out;
}

/** Wrap fetch so that every request to 1Claw (token exchange included) is counted. */
export function countingFetch(baseFetch) {
  let n = 0;
  return {
    fetch: (input, init) => {
      if (String(input?.url ?? input).startsWith(BASE_URL)) n++;
      return baseFetch(input, init);
    },
    count: () => n,
  };
}

export function createVault({ client, vaultId, now = Date.now }) {
  const cache = new Map();

  async function read(path) {
    const { data, error, meta } = await client.secrets.get(vaultId, path);
    if (error) {
      const err = new Error(`1Claw refused "${path}" (HTTP ${meta?.status}): ${error.message}`);
      err.status = meta?.status;
      throw err;
    }
    if (data.value) seen.add(data.value);
    return data.value;
  }

  return {
    getSecret(path) {
      const hit = cache.get(path);
      if (hit && now() < hit.expires) return hit.value;
      const value = read(path);
      cache.set(path, { value, expires: now() + TTL_MS });
      value.catch(() => cache.delete(path));
      return value;
    },
  };
}

/** Real client. The SDK exchanges the agent key for a JWT and keeps it in memory. */
export function connect({ apiKey, agentId, vaultId }) {
  seen.add(apiKey);
  const counter = countingFetch(globalThis.fetch);
  globalThis.fetch = counter.fetch;
  const client = createClient({ baseUrl: BASE_URL, apiKey, agentId });
  return { client, ...createVault({ client, vaultId }), requestCount: counter.count };
}

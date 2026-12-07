import { test } from "node:test";
import assert from "node:assert/strict";
import { loadEnv } from "../src/env.mjs";
import { createVault, countingFetch, redact } from "../src/vault.mjs";

const ok = (value) => ({ data: { value }, error: null, meta: { status: 200 } });

test("loadEnv names every missing variable", () => {
  assert.throws(() => loadEnv({ VAULT_ID: "v" }), /ONECLAW_API_KEY, ONECLAW_AGENT_ID/);
});

test("secret is cached for 5 minutes, then refetched", async () => {
  let calls = 0, time = 0;
  const client = { secrets: { get: async () => ok(`secret-value-${++calls}`) } };
  const vault = createVault({ client, vaultId: "v", now: () => time });
  assert.equal(await vault.getSecret("a"), "secret-value-1");
  time = 299_999;
  assert.equal(await vault.getSecret("a"), "secret-value-1");
  time = 300_000;
  assert.equal(await vault.getSecret("a"), "secret-value-2");
});

test("concurrent reads share one request", async () => {
  let calls = 0;
  const client = { secrets: { get: async () => (calls++, ok("secret-value")) } };
  const vault = createVault({ client, vaultId: "v" });
  await Promise.all([vault.getSecret("a"), vault.getSecret("a")]);
  assert.equal(calls, 1);
});

test("denied read throws with status and is not cached", async () => {
  let calls = 0;
  const client = { secrets: { get: async () => (calls++, { data: null, error: { message: "denied" }, meta: { status: 403 } }) } };
  const vault = createVault({ client, vaultId: "v" });
  await assert.rejects(vault.getSecret("x"), (e) => e.status === 403 && /x/.test(e.message));
  await assert.rejects(vault.getSecret("x"));
  assert.equal(calls, 2);
});

test("redact masks every secret that was read", async () => {
  const client = { secrets: { get: async () => ok("sk-abcdef123456") } };
  await createVault({ client, vaultId: "v" }).getSecret("a");
  assert.equal(redact("url?key=sk-abcdef123456&x=1"), "url?key=****&x=1");
});

test("only 1Claw requests are counted", async () => {
  const { fetch, count } = countingFetch(async () => "res");
  await fetch("https://api.1claw.co/v1/auth/agent-token");
  await fetch(new URL("https://api.1claw.co/v1/audit/events"));
  await fetch("https://api.openweathermap.org/data");
  assert.equal(count(), 2);
});

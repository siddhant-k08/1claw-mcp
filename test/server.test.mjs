import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const server = fileURLToPath(new URL("../src/server.mjs", import.meta.url));
// Set values win over .env, so these tests never touch a real vault.
const fake = { ONECLAW_API_KEY: "ocv_fake_for_tests", ONECLAW_AGENT_ID: "agent", VAULT_ID: "vault" };

test("lists the four tools over stdio and prints the counter at exit", async () => {
  const transport = new StdioClientTransport({ command: process.execPath, args: [server], env: fake, stderr: "pipe" });
  let log = "";
  transport.stderr.on("data", (d) => (log += d));
  const ended = new Promise((resolve) => transport.stderr.on("end", resolve));
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(transport);
  const { tools } = await client.listTools();
  await client.close();
  await ended;
  assert.deepEqual(tools.map((t) => t.name).sort(), ["get_weather", "read_forbidden_secret", "save_note", "summarize_url"]);
  assert.match(log, /1Claw requests this session: 0/);
  assert.ok(!log.includes(fake.ONECLAW_API_KEY));
});

test("fails fast when a variable is missing", () => {
  const res = spawnSync(process.execPath, [server], { env: { ...fake, VAULT_ID: "" }, encoding: "utf8", input: "" });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /Missing environment variables: VAULT_ID/);
  assert.equal(res.stdout, "");
});

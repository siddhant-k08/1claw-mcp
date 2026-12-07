import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const stub = new URL("../test-support/stub-network.mjs", import.meta.url).href;
const env = {
  ...process.env,
  ONECLAW_API_KEY: "ocv_fake_for_tests",
  ONECLAW_AGENT_ID: "agent",
  VAULT_ID: "vault",
  NODE_OPTIONS: `--import ${stub}`,
};
const run = (...args) => spawnSync(process.execPath, args, { env, encoding: "utf8", timeout: 20_000 });

test("live test passes: three tools work, the fourth is denied, nothing leaks", () => {
  const res = run(file("scripts/live-test.mjs"), "https://93.184.216.34/");
  const output = res.stdout + res.stderr;
  assert.equal(res.status, 0, output);
  assert.match(output, /4 of 4 checks passed/);
  assert.match(output, /1Claw requests this session: 5/);
  assert.ok(!output.includes("stub-secret-value-123"));
  assert.ok(!output.includes(env.ONECLAW_API_KEY));
});

test("audit formatter shows only this agent's events, with paths", () => {
  const events = [
    { timestamp: "2026-12-07T10:00:01Z", action: "secret.read", actor_id: "agent", metadata: { path: "api-keys/openweather" } },
    { timestamp: "2026-12-07T10:00:02Z", action: "policy.denied", actor_id: "agent", metadata: { path: "api-keys/forbidden" } },
    { timestamp: "2026-12-07T10:00:03Z", action: "secret.read", actor_id: "someone-else", metadata: { path: "other/path" } },
  ];
  const res = spawnSync(process.execPath, [file("scripts/audit.mjs")], { env, encoding: "utf8", input: JSON.stringify(events) });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /secret\.read\s+api-keys\/openweather/);
  assert.match(res.stdout, /policy\.denied\s+api-keys\/forbidden/);
  assert.ok(!res.stdout.includes("other/path"));
});

test("audit formatter explains empty input", () => {
  const res = spawnSync(process.execPath, [file("scripts/audit.mjs")], { env, encoding: "utf8", input: "" });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /login/);
});

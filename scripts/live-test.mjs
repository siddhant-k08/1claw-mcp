// Starts the MCP server and calls each tool once against your real vault.
// Uses about 5 1Claw requests. save_note creates one real bin on JSONBin.
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { color } from "../src/banner.mjs";

const pageUrl = process.argv[2] ?? "https://example.com";
const server = fileURLToPath(new URL("../src/server.mjs", import.meta.url));
const transport = new StdioClientTransport({ command: process.execPath, args: [server], env: process.env, stderr: "inherit" });
const client = new Client({ name: "live-test", version: "0.1.0" });
await client.connect(transport);

const succeeds = (result) => !result.isError;
const isDenied = (result) => result.isError && /HTTP 403/.test(result.content[0].text);
const checks = [
  ["get_weather", { city: "Pune" }, succeeds],
  ["summarize_url", { url: pageUrl }, succeeds],
  ["save_note", { title: "live test", text: "Hello from the 1Claw MCP demo" }, succeeds],
  ["read_forbidden_secret", {}, isDenied],
];

let passed = 0;
for (const [name, args, expected] of checks) {
  const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 90_000 });
  const good = expected(result);
  if (good) passed++;
  console.log(`\n${good ? color.green("PASS") : color.red("FAIL")} ${name}\n${result.content[0].text}`);
}
console.log(`\n${passed} of ${checks.length} checks passed`);
process.exitCode = passed === checks.length ? 0 : 1;
await client.close();

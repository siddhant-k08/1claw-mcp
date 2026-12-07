// Formats "1claw audit list --json" (piped in) and keeps only this agent's events.
// Agent tokens cannot read the audit log, so the CLI uses your own login.
import { text } from "node:stream/consumers";
import { banner, color, log } from "../src/banner.mjs";
import { loadConfig } from "../src/config.mjs";

const { agentId } = loadConfig();
log(banner());

let events;
try {
  events = JSON.parse(await text(process.stdin));
} catch {
  log(color.red("No audit data. Run: npx @1claw/cli@0.63.6 login, then npm run audit"));
  process.exit(1);
}

const mine = events.filter((event) => event.actor_id === agentId);
for (const event of mine) {
  const paint = event.action === "policy.denied" ? color.red : color.green;
  console.log(`${event.timestamp}  ${paint(event.action.padEnd(16))} ${event.metadata?.path ?? ""}`);
}
if (!mine.length) console.log("No events for this agent yet. Run: npm run live-test");

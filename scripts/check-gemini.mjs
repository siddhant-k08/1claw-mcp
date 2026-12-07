// Sends one tiny prompt to Gemini and shows the status, time and reply. Uses 2 1Claw requests.
import { color, log } from "../src/banner.mjs";
import { loadConfig } from "../src/config.mjs";
import { GEMINI_URL, PATHS } from "../src/tools.mjs";
import { connect, redact } from "../src/vault.mjs";

const { getSecret, requestCount } = connect(loadConfig());
process.on("exit", () => log(color.dim(`1Claw requests this session: ${requestCount()}`)));

const key = await getSecret(PATHS.gemini);
const started = Date.now();
const seconds = () => ((Date.now() - started) / 1000).toFixed(1);
try {
  const res = await fetch(GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ parts: [{ text: 'Reply with {"ok":true}' }] }], generationConfig: { responseMimeType: "application/json" } }),
    signal: AbortSignal.timeout(120_000),
  });
  console.log(`HTTP ${res.status} after ${seconds()}s`);
  console.log(redact((await res.text()).slice(0, 800)));
} catch (err) {
  console.log(redact(`${err.name} after ${seconds()}s: ${err.message}`));
}

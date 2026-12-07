import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadEnv } from "./env.mjs";
import { color, log } from "./banner.mjs";

const ENV_FILE = fileURLToPath(new URL("../.env", import.meta.url));

/** Read .env from the project folder (whatever the cwd is), or exit with a clear message. */
export function loadConfig() {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  try {
    return loadEnv();
  } catch (err) {
    log(color.red(err.message));
    process.exit(1);
  }
}

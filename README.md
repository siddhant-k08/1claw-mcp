# 1Claw MCP demo

An MCP server (stdio) whose tools fetch their API keys from a [1Claw](https://1claw.co) vault at call time. No API key lives in the code, the MCP client config or `.env`.

| Tool | Does | Secret path |
|---|---|---|
| `get_weather` | Current weather (OpenWeather) | `api-keys/openweather` |
| `summarize_url` | Summarizes a public page (Gemini `gemini-3.5-flash-lite`) | `api-keys/gemini` |
| `save_note` | Saves a private note (JSONBin) | `api-keys/jsonbin` |
| `read_forbidden_secret` | Demo of a denied read | `api-keys/forbidden` |

## Setup

Needs Node 20.12 or newer.

### 1. Install

```bash
npm install
```

```bash
npm test
```

Tests run offline and use no 1Claw requests.

### 2. Store the secrets

In the [1Claw dashboard](https://1claw.co), create or open a vault and add:

| Path | Value |
|---|---|
| `api-keys/openweather` | Key from https://home.openweathermap.org/api_keys |
| `api-keys/gemini` | Key from https://aistudio.google.com/apikey |
| `api-keys/jsonbin` | Master key from https://jsonbin.io |
| `api-keys/forbidden` | Any dummy text |

### 3. Create a dedicated agent

Agents, New Agent, auth method `api_key`. Turn Shroud and Intents off in the advanced options. Leave scopes empty so they come from the policies. Copy the API key (shown once).

### 4. Fill in `.env`

```bash
cp -n .env.example .env
```

Set `ONECLAW_API_KEY`, `ONECLAW_AGENT_ID` and `VAULT_ID`. These are the only credentials the project uses.

### 5. Add the policy

Log in as yourself (not as the agent):

```bash
npx @1claw/cli@0.63.6 login
```

```bash
npm run setup-policy
```

This grants `read` on exactly the three tool paths. Run it once, or you get duplicate policies.

**Check the list it prints.** A new agent may already have broad policies such as `**`, `api-keys/**` or `examples/**`. Delete every other policy for this agent:

```bash
npx @1claw/cli@0.63.6 policy delete <policy-id> -v <vault-id>
```

### 6. Run the live test

```bash
npm run live-test
```

It starts the server, calls all four tools and expects the last one to be denied. It uses 5 1Claw requests and creates one note on JSONBin.

Output from a real run (long text trimmed with `...`):

```text
PASS get_weather
{
  "city": "Pune",
  "temperature_c": 21.19,
  "humidity_percent": 64,
  "conditions": "clear sky"
}

PASS summarize_url
{
  "title": "Example Domain",
  "summary": "This web page serves as a designated example domain for use in various documentation. ..."
}

PASS save_note
{
  "saved": true,
  "id": "..."
}

PASS read_forbidden_secret
1Claw refused "api-keys/forbidden" (HTTP 403): Agent token scopes do not cover this secret path. ...

4 of 4 checks passed
1Claw requests this session: 5
```

## Claude Desktop

Config file:

- Linux: `~/.config/Claude/claude_desktop_config.json`
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Add the `mcpServers` entry (keep any other settings already in the file), then restart Claude Desktop:

```json
{
  "mcpServers": {
    "1claw-demo": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/1claw-mcp/src/server.mjs"]
    }
  }
}
```

Use your own absolute paths (`which node` and `pwd`). No `env` block is needed: the server reads `.env` from the project folder.

## The denied tool

Ask Claude to run `read_forbidden_secret`. 1Claw answers HTTP 403:

```text
1Claw refused "api-keys/forbidden" (HTTP 403): Agent token scopes do not cover this secret path.
... This token carries [api-keys/gemini, api-keys/jsonbin, api-keys/openweather].
```

The agent's token scopes are derived from its policies, so the three granted paths are all it can reach. If a policy is too broad, the tool reports that and still does not print the value.

## Audit log

Agent tokens cannot read the audit log (HTTP 403), so this uses your own CLI login and keeps only this agent's events:

```bash
npm run audit
```

Entries from a real live test with the three-path policy:

```text
2026-12-07T17:10:52.296002Z  secret.read      api-keys/jsonbin
2026-12-07T17:10:49.884183Z  secret.read      api-keys/gemini
2026-12-07T17:10:47.913284Z  secret.read      api-keys/openweather
2026-12-07T17:10:47.013171Z  auth.agent_token
```

**The denied read left no entry here.** The 1Claw docs list a `policy.denied` action, but none showed up for this agent. A likely reason, not confirmed, is that the token scope check refuses the request before the policy engine runs. The proof of the denial is the HTTP 403 from the tool.

For contrast, while the agent still had a `**` policy, the log recorded the read that should not have been possible:

```text
2026-12-07T17:03:47.924881Z  secret.read      api-keys/forbidden
```

When you are done, end your CLI session:

```bash
npx @1claw/cli@0.63.6 logout
```

## Architecture

```text
Claude Desktop
      |  MCP over stdio
      v
src/server.mjs ---- src/tools.mjs ----> OpenWeather / Gemini / JSONBin
                          |
                    src/vault.mjs ----> api.1claw.co
                    (cache, masking,     (agent key -> JWT,
                     request counter)     policy check, audit)
```

- **Secrets:** read on first use, cached in memory for 5 minutes, never written to disk. The SDK exchanges the agent key for a JWT and keeps it in memory.
- **Masking:** all tool output and errors replace any secret value read so far with `****`.
- **Logs:** go to stderr (stdout carries the MCP protocol) and contain tool names and outcomes only.
- **Request counter:** printed at exit. It counts this process's calls to `api.1claw.co`, token exchange included. CLI commands are not counted.
- **Gemini:** JSON output, retried only on 500 and 503, never on 429.
- **URL safety:** `summarize_url` refuses non-web and private addresses, redirects included. It does not defend against DNS rebinding.
- **No paid features:** Shroud is not used; Gemini is called directly.

## Quota

Check your plan's monthly limit. The 1Claw docs give new Free orgs 100 API calls a month; orgs created before 2026-11-17 keep 1,000 until 2027-01-01. A fresh server process costs 1 request for the token plus 1 per secret, then nothing until the 5 minute cache expires. Nothing polls.

## Troubleshooting

| Message | Fix |
|---|---|
| `Missing environment variables` | Fill in `.env` |
| `HTTP 404 ... not found` | Secret path is misspelled or in another vault |
| `The policy is too broad` | Delete extra policies for the agent |
| `Gemini request failed with HTTP 503` | Google is overloaded. Run `npm run check-gemini` later |

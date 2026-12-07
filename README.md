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

[SCREENSHOT: vault with the four secret paths]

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

[SCREENSHOT: policy list showing only the three paths for the agent]

### 6. Run the live test

```bash
npm run live-test
```

It starts the server, calls all four tools and expects the last one to be denied. It uses 5 1Claw requests and creates one note on JSONBin.

[SCREENSHOT: live test with 4 of 4 checks passed]


import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { banner, color, log } from "./banner.mjs";
import { loadConfig } from "./config.mjs";
import { createTools } from "./tools.mjs";
import { connect } from "./vault.mjs";

const vault = connect(loadConfig());
const tools = createTools({ getSecret: vault.getSecret });
const server = new McpServer({ name: "1claw-mcp-demo", version: "0.1.0" });

function register(name, description, inputSchema) {
  server.registerTool(name, { description, inputSchema }, async (args) => {
    const result = await tools[name](args);
    // Log the tool name and outcome only. Error text is already redacted.
    log(result.isError ? color.yellow(`${name} failed: ${result.content[0].text}`) : color.green(`${name} ok`));
    return result;
  });
}

register("get_weather", "Current weather for a city", { city: z.string().min(1) });
register("summarize_url", "Summarize a public web page", { url: z.string().url() });
register("save_note", "Save a private note to JSONBin", { title: z.string().min(1), text: z.string().min(1) });
register("read_forbidden_secret", "Demo: try to read a secret the policy does not allow. Expected to be denied.", {});

process.on("exit", () => log(color.dim(`1Claw requests this session: ${vault.requestCount()}`)));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(0));
process.stdin.on("end", () => server.close());

log(banner());
await server.connect(new StdioServerTransport());
log(color.dim("MCP server ready on stdio"));

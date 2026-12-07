import { test } from "node:test";
import assert from "node:assert/strict";
import { createTools, PATHS } from "../src/tools.mjs";
import { createVault } from "../src/vault.mjs";

const KEY = "test-key-1234567890";
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const gemini = (obj) => json({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] });
const page = () => new Response("<html><script>x()</script><p>Hello world</p></html>", { headers: { "content-type": "text/html" } });

function setup(handler, { denied = [] } = {}) {
  const read = [], requests = [];
  const client = {
    secrets: {
      get: async (_v, path) => {
        read.push(path);
        return denied.includes(path)
          ? { data: null, error: { message: "denied" }, meta: { status: 403 } }
          : { data: { value: KEY }, error: null, meta: { status: 200 } };
      },
    },
  };
  const tools = createTools({
    getSecret: createVault({ client, vaultId: "v" }).getSecret,
    fetch: async (url, init) => (requests.push({ url: String(url), init }), handler(String(url), requests.length)),
    lookup: async (host) => [{ address: host === "internal.test" ? "10.0.0.5" : "93.184.216.34" }],
    sleep: async () => {},
  });
  return { tools, read, requests };
}

test("get_weather reads only its own key and returns the weather", async () => {
  const { tools, read } = setup(() => json({ name: "Pune", main: { temp: 25, humidity: 40 }, weather: [{ description: "clear" }] }));
  const res = await tools.get_weather({ city: "Pune" });
  assert.deepEqual(read, [PATHS.weather]);
  assert.match(res.content[0].text, /Pune/);
  assert.ok(!res.isError);
});

test("an upstream error that echoes the key is masked", async () => {
  const { tools } = setup(() => { throw new Error(`boom appid=${KEY}`); });
  const res = await tools.get_weather({ city: "Pune" });
  assert.ok(res.isError);
  assert.ok(!res.content[0].text.includes(KEY));
});

test("summarize_url sends page text to Gemini and asks for JSON", async () => {
  const { tools, read, requests } = setup((url) => (url.includes("googleapis") ? gemini({ title: "T", summary: "S" }) : page()));
  const res = await tools.summarize_url({ url: "https://example.com" });
  assert.deepEqual(JSON.parse(res.content[0].text), { title: "T", summary: "S" });
  assert.deepEqual(read, [PATHS.gemini]);
  const call = requests[1];
  assert.match(call.url, /gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(call.init.headers["x-goog-api-key"], KEY);
  assert.equal(JSON.parse(call.init.body).generationConfig.responseMimeType, "application/json");
  assert.ok(!call.init.body.includes("x()"));
});

test("Gemini is retried on 503 and not on 429", async () => {
  const a = setup((url, n) => (!url.includes("googleapis") ? page() : n === 2 ? json({}, 503) : gemini({ summary: "S" })));
  assert.ok(!(await a.tools.summarize_url({ url: "https://example.com" })).isError);
  assert.equal(a.requests.length, 3);
  const b = setup((url) => (url.includes("googleapis") ? json({}, 429) : page()));
  assert.ok((await b.tools.summarize_url({ url: "https://example.com" })).isError);
  assert.equal(b.requests.length, 2);
});

test("summarize_url refuses non-web and private addresses, redirects included", async () => {
  for (const url of ["file:///etc/passwd", "http://internal.test/", "http://127.0.0.1/", "http://[::1]/", "http://[::ffff:127.0.0.1]/"]) {
    const { tools, requests, read } = setup(page);
    assert.ok((await tools.summarize_url({ url })).isError, url);
    assert.equal(requests.length + read.length, 0, url);
  }
  const { tools, requests } = setup(() => new Response(null, { status: 302, headers: { location: "http://internal.test/" } }));
  assert.ok((await tools.summarize_url({ url: "https://example.com" })).isError);
  assert.equal(requests.length, 1);
});

test("save_note stores a private bin and returns its id", async () => {
  const { tools, read, requests } = setup(() => json({ metadata: { id: "bin123" } }));
  const res = await tools.save_note({ title: "t", text: "hello" });
  assert.match(res.content[0].text, /bin123/);
  assert.deepEqual(read, [PATHS.jsonbin]);
  assert.equal(requests[0].init.headers["X-Master-Key"], KEY);
  assert.equal(requests[0].init.headers["X-Bin-Private"], "true");
});

test("read_forbidden_secret reports the policy denial", async () => {
  const { tools } = setup(page, { denied: [PATHS.forbidden] });
  const res = await tools.read_forbidden_secret();
  assert.ok(res.isError);
  assert.match(res.content[0].text, /HTTP 403/);
});

test("read_forbidden_secret never returns the value if the policy is too broad", async () => {
  const { tools } = setup(page);
  const res = await tools.read_forbidden_secret();
  assert.ok(res.isError);
  assert.match(res.content[0].text, /too broad/);
  assert.ok(!res.content[0].text.includes(KEY));
});

test("a timeout names the service that was slow", async () => {
  const { tools } = setup((url) => {
    if (url.includes("googleapis")) throw new DOMException("aborted", "TimeoutError");
    return page();
  });
  const res = await tools.summarize_url({ url: "https://example.com" });
  assert.equal(res.content[0].text, "Gemini did not answer within 45s");
});

// Preloaded with --import so the scripts can be tested without any real network.
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

globalThis.fetch = async (input) => {
  const url = String(input?.url ?? input);
  if (url.endsWith("/v1/auth/agent-token")) return json({ access_token: "stub-jwt", expires_in: 900 });
  if (url.includes("/secrets/api-keys/forbidden")) return json({ detail: "No permission" }, 403);
  if (url.includes("/secrets/")) return json({ value: "stub-secret-value-123" });
  if (url.includes("openweathermap")) return json({ name: "Pune", main: { temp: 25, humidity: 40 }, weather: [{ description: "clear" }] });
  if (url.includes("googleapis")) return json({ candidates: [{ content: { parts: [{ text: '{"title":"T","summary":"S"}' }] } }] });
  if (url.includes("jsonbin")) return json({ metadata: { id: "bin123" } });
  return new Response("<p>Hello</p>");
};

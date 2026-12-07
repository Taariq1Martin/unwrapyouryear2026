// TEMPORARY diagnostics. Delete this file (and public/debug.html) before submitting.
// Shows whether the AI Gateway is configured and which models answer. Never prints secrets.

const CANDIDATES = ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-sonnet-4-6", "claude-haiku-4-5"];

export default async (req) => {
  const base = process.env.ANTHROPIC_BASE_URL;
  const key = process.env.ANTHROPIC_API_KEY;
  const out = { time: new Date().toISOString(), configuredModel: process.env.AI_MODEL || "claude-haiku-5-5 (default)", env: {}, tests: [] };

  let host = "";
  try { host = base ? new URL(base).host : ""; } catch { host = "(not a valid URL)"; }
  out.env.ANTHROPIC_BASE_URL = base ? "set -> " + host : "MISSING";
  out.env.ANTHROPIC_API_KEY = key ? "set (length " + key.length + ")" : "MISSING";
  out.env.relatedVariableNames = Object.keys(process.env).filter((n) => /ANTHROPIC|OPENAI|GEMINI|AI_GATEWAY|NETLIFY_AI/i.test(n)).sort();

  if (!base || !key) {
    out.verdict = "NO_GATEWAY";
    return resp(out);
  }

  const wanted = new URL(req.url).searchParams.get("model");
  const models = wanted ? [wanted] : CANDIDATES;

  out.tests = await Promise.all(models.map(async (model) => {
    const t0 = Date.now();
    try {
      const r = await fetch(`${base}/v1/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: 16, messages: [{ role: "user", content: "Reply with the word OK." }] }),
      });
      const text = (await r.text()).slice(0, 350).split(key).join("[key]");
      return { model, status: r.status, ok: r.ok, ms: Date.now() - t0, body: text };
    } catch (e) {
      return { model, status: 0, ok: false, ms: Date.now() - t0, body: "Exception: " + String(e?.message || e).slice(0, 200) };
    }
  }));

  out.verdict = out.tests.some((t) => t.ok) ? "GATEWAY_WORKS" : "GATEWAY_REJECTED_ALL";
  return resp(out);
};

function resp(obj) {
  return new Response(JSON.stringify(obj, null, 2), { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

export const config = { path: "/api/debug" };

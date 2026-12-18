import { readBody, send, rateLimited } from "./_lib.js";
import { extractPlans } from "./_core.js";

// POST /api/extract  { text, now?, tz? }  ->  calendar-ready plans as JSON
export default async function handler(req, res) {
  if (req.method === "OPTIONS") { res.setHeader("Access-Control-Allow-Headers", "Content-Type"); return send(res, 204, {}); }
  if (req.method !== "POST") return send(res, 405, { ok: false, message: "Send a POST with the message text." });
  if (rateLimited(req)) return send(res, 429, { ok: false, message: "That's a lot of plans! Try again in an hour." });
  try {
    const body = await readBody(req);
    const text = String(body.text || body.input || "").trim();
    if (!text) return send(res, 400, { ok: false, message: "Nothing to read. Share a message, a screenshot or an event link." });
    const plans = await extractPlans({ text, now: body.now, tz: body.tz });
    return send(res, 200, {
      ok: true,
      count: plans.length,
      plans,
      first: plans[0] || null,
      message: plans.length ? plans.map((p) => p.line).join("\n") : "No plans found in that. Try sharing the message where the time was agreed.",
    });
  } catch (err) {
    return send(res, 500, { ok: false, message: err.message || "Something went wrong." });
  }
}

// Helpers for the API routes. Files starting with "_" are not routes on Vercel.

export async function readBody(req, limit = 200_000) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new Error("That's too much text. Share just the message about the plan.");
    chunks.push(c);
  }
  const raw = Buffer.concat(chunks).toString();
  try { return JSON.parse(raw || "{}"); } catch { return { text: raw }; } // Shortcuts can also send plain text
}

export function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.end(JSON.stringify(payload));
}

// Best-effort per-IP limit. Serverless instances don't share memory, so this
// slows casual abuse; Groq's own limits are the backstop.
const hits = new Map();
export function rateLimited(req, { limit = 40, windowMs = 60 * 60 * 1000 } = {}) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) return true;
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}

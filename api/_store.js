// Saved plans live in Upstash Redis (added from Vercel's Storage tab), reached
// over its REST API so there's nothing to install. Each person's plans sit under
// their private Docket code; nothing links a code to a name or account.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEEP_DAYS = 180; // plans are deleted after 6 months without any activity

export const validCode = (c) => typeof c === "string" && /^[a-z0-9]{10,32}$/.test(c);
const key = (code) => `docket:${code}:plans`;

async function redis(...command) {
  if (!URL_ || !TOKEN) throw new Error("Storage isn't set up yet. Connect Upstash Redis in the Vercel project's Storage tab.");
  const res = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(`Storage error: ${data.error || res.status}`);
  return data.result;
}

export async function listPlans(code) {
  const flat = (await redis("HGETALL", key(code))) || [];
  const plans = [];
  for (let i = 0; i < flat.length; i += 2) {
    try { plans.push(JSON.parse(flat[i + 1])); } catch {}
  }
  return plans.sort((a, b) => (a.start_iso || "9").localeCompare(b.start_iso || "9"));
}

export async function savePlans(code, plans) {
  if (!plans.length) return;
  const args = [];
  for (const p of plans) args.push(p.id, JSON.stringify(p));
  await redis("HSET", key(code), ...args);
  await redis("EXPIRE", key(code), KEEP_DAYS * 86400);
}

export async function getPlan(code, id) {
  const raw = await redis("HGET", key(code), id);
  return raw ? JSON.parse(raw) : null;
}

export async function deletePlan(code, id) {
  await redis("HDEL", key(code), id);
}

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

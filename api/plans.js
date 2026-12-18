// /api/plans: your saved Docket.
//   GET    ?code=...                       -> all your plans
//   GET    ?code=...&id=...&format=ics     -> one plan as a calendar file (with its alert)
//   POST   { code, text, now?, tz? }       -> reads the message, saves the plans it finds
//   PATCH  { code, id, status?, done? }    -> mark a maybe as confirmed, or a to-do as done
//   DELETE ?code=...&id=...                -> remove a plan
// POST answers in the same shape as /api/extract, so an existing Shortcut only
// needs its URL changed and a "code" field added.

import { readBody, send, rateLimited } from "./_lib.js";
import { extractPlans } from "./_core.js";
import { listPlans, savePlans, getPlan, deletePlan, validCode, newId } from "./_store.js";
import { toIcs } from "./_ics.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return send(res, 204, {});
  }
  try {
    const url = new URL(req.url, "http://localhost");
    const body = ["POST", "PATCH"].includes(req.method) ? await readBody(req) : {};
    const code = String(body.code || url.searchParams.get("code") || "").trim().toLowerCase();
    if (!validCode(code)) return send(res, 400, { ok: false, message: "Missing or invalid Docket code." });

    if (req.method === "GET") {
      const id = url.searchParams.get("id");
      if (id && url.searchParams.get("format") === "ics") {
        const plan = await getPlan(code, id);
        if (!plan) return send(res, 404, { ok: false, message: "That plan isn't on your Docket anymore." });
        res.statusCode = 200;
        res.setHeader("Content-Type", "text/calendar; charset=utf-8");
        res.setHeader("Content-Disposition", 'inline; filename="docket.ics"');
        return res.end(toIcs([plan]));
      }
      return send(res, 200, { ok: true, plans: await listPlans(code) });
    }

    if (req.method === "POST") {
      if (rateLimited(req)) return send(res, 429, { ok: false, message: "That's a lot of plans! Try again in an hour." });
      const text = String(body.text || body.input || "").trim();
      if (!text) return send(res, 400, { ok: false, message: "Nothing to read. Share a message, a screenshot or an event link." });
      const found = await extractPlans({ text, now: body.now, tz: body.tz });
      const added = found.map((p) => ({ ...p, id: newId(), done: false, source: String(body.source || "").slice(0, 40), added_at: new Date().toISOString() }));
      await savePlans(code, added);
      return send(res, 200, {
        ok: true,
        count: added.length,
        plans: added,
        first: added[0] || null,
        message: added.length
          ? `Added to your Docket:\n${added.map((p) => p.line).join("\n")}`
          : "No plans found in that. Try sharing the message where the time was agreed.",
      });
    }

    if (req.method === "PATCH") {
      const plan = await getPlan(code, String(body.id || ""));
      if (!plan) return send(res, 404, { ok: false, message: "That plan isn't on your Docket anymore." });
      if (body.status === "confirmed" || body.status === "maybe") {
        plan.status = body.status;
        plan.calendar_title = plan.status === "maybe" ? `Maybe: ${plan.title}` : plan.title;
      }
      if (typeof body.done === "boolean") plan.done = body.done;
      await savePlans(code, [plan]);
      return send(res, 200, { ok: true, plan });
    }

    if (req.method === "DELETE") {
      const id = url.searchParams.get("id") || body.id;
      if (!id) return send(res, 400, { ok: false, message: "Which plan? Missing id." });
      await deletePlan(code, id);
      return send(res, 200, { ok: true });
    }

    return send(res, 405, { ok: false, message: "Unsupported method." });
  } catch (err) {
    return send(res, 500, { ok: false, message: err.message || "Something went wrong." });
  }
}

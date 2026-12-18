// GET or POST /api/ics?text=...&now=...&tz=...
// Returns the plans as a calendar file (.ics). Opened on an iPhone, iOS shows
// its own "Add All" screen, and each event already carries a 1-hour alert.
// This is what lets the Docket Shortcut be just a few actions long.

import { readBody, rateLimited } from "./_lib.js";
import { extractPlans } from "./_core.js";
import { toIcs } from "./_ics.js";

const htmlEsc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function page(res, status, title, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Docket</title>
<body style="font:17px/1.5 system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1.2rem;color:#15213B">
<h1 style="font-size:1.4rem">${htmlEsc(title)}</h1><p>${htmlEsc(body)}</p></body>`);
}

export default async function handler(req, res) {
  if (rateLimited(req)) return page(res, 429, "Too many requests", "Try again in an hour.");
  try {
    const url = new URL(req.url, "http://localhost");
    let { text, now, tz } = Object.fromEntries(url.searchParams);
    if (req.method === "POST") {
      const body = await readBody(req);
      text = body.text || body.input || text;
      now = body.now || now;
      tz = body.tz || tz;
    }
    if (!text || !String(text).trim()) return page(res, 400, "Nothing to read", "Share a message, a screenshot or an event link with Docket.");

    const plans = (await extractPlans({ text, now, tz })).filter((p) => p.start_iso);
    if (!plans.length) return page(res, 200, "No plans found", "Docket couldn't find a date or time in that. Try sharing the message where the plan was agreed.");

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="docket.ics"');
    res.setHeader("Cache-Control", "no-store");
    res.end(toIcs(plans));
  } catch (err) {
    return page(res, 500, "Something went wrong", err.message || "Try again in a moment.");
  }
}

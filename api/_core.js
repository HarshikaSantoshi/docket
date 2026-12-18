// Shared by /api/extract (JSON for the website and Shortcut) and /api/ics (calendar file).
// POST /api/extract
// Body: { text, now?, tz? }  (or plain text)
//   text: a message, email, screenshot text, or an event link (Luma, Partiful, Eventbrite, Meetup)
//   now:  the phone's current time as ISO 8601 with offset, e.g. 2026-12-17T21:30:00-08:00
//   tz:   optional IANA time zone, e.g. America/Los_Angeles
// Returns calendar-ready plans the iPhone Shortcut can add with one tap.


const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
const MAX_TEXT = 6000;
const EVENT_SITES = /^(www\.)?(lu\.ma|luma\.com|partiful\.com|eventbrite\.[a-z.]+|meetup\.com)$/i;

const SYSTEM = `You read messages, emails, screenshots and event pages, and pull out plans the person has committed to, so they can go on their calendar.

Rules:
- Relative times like "in one hour" or "tomorrow" count from when that message was sent, if the screenshot shows it (a header like "Tue, Nov 3 at 12:44 PM"), not from now. Quoted or replied-to messages count too.
- If a screenshot shows when the messages were sent (a header like "Wed, Dec 16" or "Yesterday"), read relative dates like "Saturday" from that day. Otherwise use the "now" timestamp to turn relative dates into real dates: "tomorrow", "Thursday" (the next Thursday after now, or today if now is Thursday and the time hasn't passed), "next week Tuesday", "tonight".
- Be inclusive: any meetup, call, class, event or task with a day or time is a plan. The person shared this message on purpose because it has a plan in it.
- status "confirmed" when it's agreed or booked (a booking, a registration, "see you then", "works for me", "let's meet Saturday at 2:30"). status "maybe" when it's tentative or still a question ("maybe", "I'll try", "pencil me in", "does Saturday work?"). Only leave out plans that were clearly declined or cancelled.
- Text from screenshots includes app labels and clutter: ignore things like "Business chat", "Active now", "You replied", "Seen 7h ago", "Message...", "Delivered" and message timestamps (those are when messages were sent, not plan times). The chat's name or username at the top is who the plan is with.
- Messages are casual and may have typos ("let meet sat 2:30", "tmrw", "2.30pm"); read them the way a friend would.
- kind "event" has a time or a place to be. kind "reminder" is a task with a deadline and no place ("send the deck by Friday").
- Times are local to the person: write them as YYYY-MM-DDTHH:MM with no offset. If there's a date but no time, set all_day true and use T00:00.
- If no end time is given, leave end empty.
- title: short and human, like "Coffee with Vince", "Pilates", "AI Builders Night". When you know who it's with, put their first name in the title ("Meet Muskan at Sunnyvale Baylands Park", "Drinks with Priya"). Include a name only if the text gives one.
- Turn usernames and handles into readable names: "muskannagarwal" becomes "Muskan Agarwal", "riya.sharma_" becomes "Riya Sharma". Use the readable name in people and its first name in the title. Never use placeholders like [Name] or "someone"; if no name is given, leave it out ("Drinks", not "Drinks with [Name]").
- location: the place or address as written, or "Zoom"/"Google Meet" for calls, or empty.
- people: names of who it's with. Screenshots of chats usually show the other person's name (or the group name) at the top: that's who the plan is with. A sender name before a message ("Priya: see you at 7") counts too.
- notes: one line of useful detail (what to bring, the link, the room), or empty.
- emoji: one emoji that fits the plan (☕ coffee, 🧘 pilates, 🎉 party, 💻 call, 🍽️ dinner, 📦 a to-do).
- If nothing is a plan, return an empty list.

Return only JSON: {"plans":[{"title":"","kind":"event|reminder","status":"confirmed|maybe","start":"YYYY-MM-DDTHH:MM","end":"","all_day":false,"location":"","people":[],"notes":"","emoji":"","confidence":0.0}]}`;

// ---------- Time helpers ----------
function offsetFromIso(iso) {
  const m = String(iso || "").match(/([+-]\d{2}):?(\d{2})$|Z$/);
  if (!m) return null;
  if (m[0] === "Z") return "+00:00";
  return `${m[1]}:${m[2]}`;
}

function offsetForZone(localIso, tz) {
  // The UTC offset of a time zone on a given day (handles daylight saving changes).
  try {
    const d = new Date(`${localIso.slice(0, 10)}T12:00:00Z`);
    const part = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" })
      .formatToParts(d).find((p) => p.type === "timeZoneName")?.value || "";
    const m = part.match(/GMT([+-]\d{2}):?(\d{2})?/);
    if (m) return `${m[1]}:${m[2] || "00"}`;
    if (part === "GMT") return "+00:00";
  } catch {}
  return null;
}

function toIso(local, tz, fallbackOffset) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(local || "")) return "";
  const base = local.slice(0, 16) + ":00";
  return base + ((tz && offsetForZone(base, tz)) || fallbackOffset || "+00:00");
}

function addMinutes(iso, minutes) {
  const off = offsetFromIso(iso) || "+00:00";
  const d = new Date(new Date(iso).getTime() + minutes * 60000);
  // Re-express in the same offset as the start.
  const sign = off[0] === "-" ? -1 : 1;
  const [h, m] = off.slice(1).split(":").map(Number);
  const local = new Date(d.getTime() + sign * (h * 60 + m) * 60000);
  return local.toISOString().slice(0, 19) + off;
}

// "December 18, 2026 at 1:00 PM": a format the Shortcuts app reads reliably.
function friendly(iso, allDay) {
  if (!iso) return "";
  const [date, time] = iso.split("T");
  const [y, mo, d] = date.split("-").map(Number);
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const dayPart = `${months[mo - 1]} ${d}, ${y}`;
  if (allDay) return dayPart;
  let [hh, mm] = time.slice(0, 5).split(":").map(Number);
  const ampm = hh >= 12 ? "PM" : "AM";
  hh = hh % 12 || 12;
  return `${dayPart} at ${hh}:${String(mm).padStart(2, "0")} ${ampm}`;
}

function shortLine(p) {
  if (!p.start_iso) return p.title;
  const d = new Date(p.start_iso.slice(0, 19) + "Z"); // read the local wall-clock time as-is
  const day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const time = p.all_day ? "all day" : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  return [p.status === "maybe" ? `Maybe: ${p.title}` : p.title, `${day}, ${time}`, p.location].filter(Boolean).join(", ");
}


// ---------- Weekday safety net ----------
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function nextDays(localDate, n) {
  const out = [];
  const d = new Date(localDate + "T12:00:00Z");
  for (let i = 0; i < n; i++) {
    out.push({ date: d.toISOString().slice(0, 10), weekday: WEEKDAYS[d.getUTCDay()] });
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}
// Models sometimes pick a date whose weekday doesn't match the text ("Saturday" -> a Wednesday).
// If the text names exactly one weekday and the date isn't that weekday, move it to the next one.
function fixWeekday(p, text, localDate) {
  if (!p || !p.start || !/^\d{4}-\d{2}-\d{2}/.test(p.start)) return p;
  const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
  // Weekdays inside a date ("Tue, Nov 3", "Tuesday 3 November") are chat headers, not plans.
  const lower = String(text).toLowerCase()
    .replace(new RegExp(`\\b(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*,?\\s+(${MONTH}\\s+\\d{1,2}|\\d{1,2}\\s+${MONTH})`, "g"), " ");
  const named = WEEKDAYS.filter((w) => new RegExp(`\\b(${w.toLowerCase()}|${w.slice(0, 3).toLowerCase()})\\b`).test(lower));
  if (named.length !== 1) return p;
  const want = WEEKDAYS.indexOf(named[0]);
  const got = new Date(p.start.slice(0, 10) + "T12:00:00Z").getUTCDay();
  if (want === got) return p;
  const [, mm, dd] = p.start.slice(0, 10).split("-").map(Number);
  const MONTHS = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
  if (new RegExp(`\\b${MONTHS[mm - 1]}[a-z]*\\.?\\s+${dd}\\b|\\b${dd}\\s+${MONTHS[mm - 1]}`).test(lower)) return p;
  const next = nextDays(localDate, 8).find((d, i) => i > 0 && d.weekday === named[0]) || nextDays(localDate, 8).find((d) => d.weekday === named[0]);
  const shift = (s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? next.date + s.slice(10) : s);
  return { ...p, start: shift(p.start), end: p.end && p.end.slice(0, 10) === p.start.slice(0, 10) ? shift(p.end) : p.end };
}

// ---------- Event links ----------
// For a shared Luma/Partiful/Eventbrite/Meetup link, read the page's own event details.
async function readEventPage(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !EVENT_SITES.test(u.hostname)) return null;
  try {
    const res = await fetch(u.toString(), { headers: { "User-Agent": "Mozilla/5.0 (Docket)" }, redirect: "follow", signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 400_000);
    const pick = (re) => (html.match(re) || [])[1] || "";
    const jsonLd = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join("\n").slice(0, 4000);
    const title = pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i) || pick(/<title>([^<]+)/i);
    const desc = pick(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)/i);
    return `Event page: ${u.toString()}\nTitle: ${title}\nDescription: ${desc}\nStructured data: ${jsonLd}`;
  } catch {
    return null;
  }
}

// ---------- Groq ----------
async function askGroq(messages, withEffort = true) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY is not set on the server.");
  const body = { model: MODEL, messages, temperature: 0.1, max_tokens: 1500, response_format: { type: "json_object" } };
  if (withEffort) body.reasoning_effort = "low"; // faster answers from reasoning models
  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  if (res.status === 400 && withEffort) return askGroq(messages, false); // model doesn't take reasoning_effort
  if (res.status === 429) throw new Error("Docket is busy right now. Try again in a minute.");
  if (!res.ok) throw new Error(`The AI service returned ${res.status}.`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

function parsePlans(text) {
  const cleaned = String(text).replace(/```json|```/g, "").trim();
  let obj;
  try { obj = JSON.parse(cleaned); } catch {
    const a = cleaned.indexOf("{"), b = cleaned.lastIndexOf("}");
    obj = a >= 0 && b > a ? JSON.parse(cleaned.slice(a, b + 1)) : { plans: [] };
  }
  return Array.isArray(obj.plans) ? obj.plans : [];
}

export async function extractPlans({ text, now, tz }) {
  text = String(text || "").trim().slice(0, MAX_TEXT);
  if (!text) return [];
  const body = { tz, now };
    tz = typeof body.tz === "string" && body.tz.includes("/") ? body.tz : "";
    now = String(body.now || new Date().toISOString());
    const fallbackOffset = offsetFromIso(now) || (tz && offsetForZone(now.slice(0, 16), tz)) || "+00:00";

    // A bare event link: read the event page itself.
    const onlyUrl = text.match(/^https?:\/\/\S+$/);
    if (onlyUrl) {
      const page = await readEventPage(onlyUrl[0]);
      if (page) text = page.slice(0, MAX_TEXT);
    }

    // The weekday of the phone's own local date (not UTC). At 8:54 PM on Thursday
    // in California it's already Friday in UTC, which made "Saturday" land on Friday.
    const localDate = /^\d{4}-\d{2}-\d{2}/.test(now) ? now.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const weekday = new Date(localDate + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
    const upcoming = nextDays(localDate, 14).map((d) => `${d.weekday} = ${d.date}`).join(", ");
    const raw = await askGroq([
      { role: "system", content: SYSTEM },
      { role: "user", content: `now: ${now} (${weekday})${tz ? `, time zone ${tz}` : ""}\nUpcoming days (use these exact dates; "Saturday" means the first Saturday in this list unless the text says otherwise): ${upcoming}\n\nText:\n${text}` },
    ]);

    const plans = parsePlans(raw)
      .map((p) => fixWeekday(p, text, localDate))
      .filter((p) => p && p.title && (p.kind === "reminder" || p.start))
      .slice(0, 8)
      .map((p) => {
        const allDay = Boolean(p.all_day);
        const start_iso = toIso(p.start, tz, fallbackOffset);
        let end_iso = toIso(p.end, tz, fallbackOffset);
        if (start_iso && !allDay && (!end_iso || end_iso <= start_iso)) end_iso = addMinutes(start_iso, 60);
        const plan = {
          // Safety net: drop placeholder text like "[Name]" if the model adds it anyway.
          title: String(p.title).replace(/\s*(with|w\/)?\s*\[[^\]]*\]/gi, "").replace(/\s{2,}/g, " ").trim().slice(0, 120) || "Plan",
          kind: p.kind === "reminder" ? "reminder" : "event",
          status: p.status === "maybe" ? "maybe" : "confirmed",
          all_day: allDay,
          start_iso,
          end_iso,
          start_text: friendly(start_iso, allDay),
          end_text: friendly(end_iso, allDay),
          location: String(p.location || "").slice(0, 200),
          people: Array.isArray(p.people) ? p.people.slice(0, 10).map(String).filter((n) => n && !/^\[.*\]$/.test(n)) : [],
          notes: String(p.notes || "").slice(0, 300),
          emoji: [...String(p.emoji || "")].slice(0, 2).join("") || (p.kind === "reminder" ? "📦" : "📅"),
          alert_minutes: allDay ? 0 : 60,
          confidence: Math.max(0, Math.min(1, Number(p.confidence) || 0.7)),
        };
        plan.calendar_title = plan.status === "maybe" ? `Maybe: ${plan.title}` : plan.title;
        plan.line = shortLine(plan);
        return plan;
      });

  return plans;
}

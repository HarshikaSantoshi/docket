// Turns plans into a calendar file (.ics) with alerts. Shared by /api/ics and /api/plans.

const esc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// Fold long lines at 75 characters, as the calendar format requires.
function fold(line) {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(" " + line.slice(i, i + 74));
  return parts.join("\r\n");
}

const utcStamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dateOnly = (iso) => iso.slice(0, 10).replace(/-/g, "");
function nextDay(iso) {
  const d = new Date(iso.slice(0, 10) + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export function toIcs(plans) {
  const now = utcStamp(new Date().toISOString());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Docket//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const p of plans) {
    if (!p.start_iso) continue;
    const allDay = p.all_day || p.kind === "reminder";
    const title = p.kind === "reminder" ? `To do: ${p.title}` : p.calendar_title;
    const desc = [p.notes, p.people.length ? `With ${p.people.join(", ")}` : "", "Added with Docket"].filter(Boolean).join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${Math.random().toString(36).slice(2)}-${Date.now()}@docket`,
      `DTSTAMP:${now}`,
      allDay ? `DTSTART;VALUE=DATE:${dateOnly(p.start_iso)}` : `DTSTART:${utcStamp(p.start_iso)}`,
      allDay ? `DTEND;VALUE=DATE:${nextDay(p.start_iso)}` : `DTEND:${utcStamp(p.end_iso || p.start_iso)}`,
      `SUMMARY:${esc(title)}`,
    );
    if (p.location) lines.push(`LOCATION:${esc(p.location)}`);
    lines.push(`DESCRIPTION:${esc(desc)}`);
    // Timed events: alert 1 hour before. To-dos and all-day plans: alert at 9am that day.
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, allDay ? "TRIGGER:PT9H" : "TRIGGER:-PT60M", "END:VALARM");
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}


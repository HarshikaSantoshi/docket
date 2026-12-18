# Docket

**Everything you said yes to, in one place.**

Plans don't only live in your calendar. They're in a WhatsApp thread, a text, an email reply, a Luma or Partiful invite, a pilates booking. Docket is an iPhone Shortcut: share any of those, and it puts the plan on your calendar with a reminder an hour before. Every morning, it tells you what's on today.

**Try it:** paste a message at the Docket website and see what it finds.

The AI runs on [Groq](https://groq.com).

## How it works

1. **Share** a message, email, screenshot or event link to the Docket shortcut. Screenshots are turned into text on the phone itself.
2. **The server reads it.** A fast model on Groq finds each plan: what, when, where, who, and whether it's a yes or a maybe. It turns "Thursday at 1" into a real date using your phone's current time and time zone, including daylight saving changes. For a bare Luma, Partiful, Eventbrite or Meetup link, it reads the event page itself.
3. **You confirm.** The shortcut shows "Coffee with Vince, Thu, Dec 18, 1:00 PM, Blue Bottle." Tap Add, and it goes on your iPhone calendar with an alert an hour before. Tasks with a deadline go to Reminders instead.
4. **Morning summary.** An automation at 8 AM lists today's plans, including anything marked "Maybe."
5. **Optional automations** catch confirmation emails (Luma, Partiful, class bookings) and messages like "see you at 6" on their own, with a tap to confirm.

Setup steps are in [docs/SHORTCUTS.md](docs/SHORTCUTS.md).

## Privacy

Only what you share is read. Docket never connects to your inbox, chats or calendar accounts: the shortcut adds events using your phone's own calendar. The server keeps nothing.

## The API

`POST /api/extract` with `{ "text": "...", "now": "2026-12-17T21:30:00-08:00" }` returns:

```json
{
  "ok": true,
  "count": 1,
  "plans": [{
    "title": "Coffee with Vince",
    "calendar_title": "Coffee with Vince",
    "kind": "event",
    "status": "confirmed",
    "start_iso": "2026-12-18T13:00:00-08:00",
    "end_iso": "2026-12-18T14:00:00-08:00",
    "start_text": "December 18, 2026 at 1:00 PM",
    "location": "Blue Bottle",
    "people": ["Vince"],
    "alert_minutes": 60,
    "line": "Coffee with Vince, Fri, Dec 18, 1:00 PM, Blue Bottle"
  }],
  "message": "Coffee with Vince, Fri, Dec 18, 1:00 PM, Blue Bottle"
}
```

## Run it yourself

```bash
npm i -g vercel
cp .env.example .env   # add GROQ_API_KEY
vercel dev
```

## What I'd change

- **Android:** a web app that appears in Android's share menu would bring the same flow there.
- **Duplicates:** if you share the same plan twice, it's added twice. The shortcut could check your calendar for a matching event first.
- **Changes and cancellations:** "Can we push to 2?" should move the existing event, not add a new one.

## License

MIT


# Docket

**Everything you said yes to, in one place.**

Plans don't only live in your calendar. They're in a WhatsApp thread, a text, an email reply, a Luma or Partiful invite, a pilates booking. Share any of those to Docket, and it finds the plan and puts it on your day. Docket is an app you add to your Home Screen, on iPhone or Android, that shows your plans day by day.

**Try it:** paste a message at [get-my-docket.vercel.app](https://get-my-docket.vercel.app) and see what it finds.

The AI runs on [Groq](https://groq.com).

## Set up Docket (2 minutes)

**iPhone**
1. Open [get-my-docket.vercel.app/app](https://get-my-docket.vercel.app/app) in Safari, tap Share, then **Add to Home Screen**.
2. Open Docket from your Home Screen, tap ⚙︎, and **Copy code**.
3. Add the [Docket shortcut](https://www.icloud.com/shortcuts/37b40b237962418692333ff156155e5a) and paste your code when it asks.
4. Add [Docket Screen](https://www.icloud.com/shortcuts/e14d31ed468241d9b57d7b02008294ac), then go to Settings → Accessibility → Touch → Back Tap → **Double Tap** → Docket Screen.

Now, in any chat, either long-press a message → Share → **Docket**, or just double-tap the back of your phone. The plan shows up in Docket on the right day.

**Android**
1. Open [get-my-docket.vercel.app/app](https://get-my-docket.vercel.app/app) in Chrome, tap ⋮, then **Add to Home screen** (or Install app).
2. In any app, long-press a message → Share → **Docket**.

## The app

Open [get-my-docket.vercel.app/app](https://get-my-docket.vercel.app/app) and add it to your Home Screen.

- **Day by day:** each plan is a colored card with an emoji, the time, the place and who it's with. Swipe or tap the week strip to change days. Maybes are striped, and to-dos get a checkbox.
- **Add plans** by pasting a message at the bottom, by sharing to Docket from Android's share menu, or from the iPhone Shortcut.
- **No account:** your plans are saved under a private Docket code. Enter the same code on another device to see the same plans. Plans are deleted after six months without activity.
- **Add to phone calendar** on any card gives you an alert an hour before.

## How it works

1. **Share** a message, email, screenshot or event link to the Docket shortcut. Screenshots are turned into text on the phone itself.
2. **The server reads it.** A fast model on Groq finds each plan: what, when, where, who, and whether it's a yes or a maybe. It turns "Thursday at 1" into a real date using your phone's current time and time zone, including daylight saving changes. For a bare Luma, Partiful, Eventbrite or Meetup link, it reads the event page itself.
3. **You confirm.** Docket sends back a calendar file, and your iPhone shows its own **Add All** screen: "Coffee with Vince, Thu, Dec 18, 1:00 PM, Blue Bottle," with an alert an hour before already set. To-dos come through as all-day events with a 9 AM alert.
4. **Morning summary.** An automation at 8 AM lists today's plans, including anything marked "Maybe."
5. **Optional automations** catch confirmation emails (Luma, Partiful, class bookings) and messages like "see you at 6" on their own, with a tap to confirm.

Get the shortcuts: [Docket](https://www.icloud.com/shortcuts/37b40b237962418692333ff156155e5a) and [Docket Screen](https://www.icloud.com/shortcuts/e14d31ed468241d9b57d7b02008294ac) (for Back Tap). Build-it-yourself steps are in [docs/SHORTCUTS.md](docs/SHORTCUTS.md).

## Privacy

Only what you share is read. Docket never connects to your inbox, chats or calendar accounts: the shortcut adds events using your phone's own calendar. The server keeps nothing.

## The API

`POST /api/plans` with `{ "code": "...", "text": "...", "now": "..." }` reads the message and saves the plans to your Docket. `GET /api/plans?code=...` lists them.

`GET /api/ics?text=...&now=...` returns the plans as a calendar file, which is what the Shortcut opens.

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
cp .env.example .env   # add GROQ_API_KEY, plus Upstash Redis (Vercel → Storage)
vercel dev
```

## What I'd change

- **Reminders from the app itself:** push notifications for "starting in an hour," on both iPhone and Android.
- **Duplicates:** if you share the same plan twice, it's added twice. The shortcut could check your calendar for a matching event first.
- **Changes and cancellations:** "Can we push to 2?" should move the existing event, not add a new one.

## License

MIT

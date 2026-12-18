# Decisions: Docket

Why this project is built the way it is. Written from the build chat (Dec 17, 2026).

## The idea

- **A daily view of everything you committed to, not just what's on your calendar.** Plans get agreed in WhatsApp, texts, email threads, Luma and Partiful invites and class bookings, and most never make it onto the calendar.
- **Rejected along the way:** a free-trial and return-window reminder, a parking-sign reader, an event follow-up tool, and a web app that signs into Gmail and Google Calendar. The idea needed to live on the phone, where the plans happen.

## Phone-first, as a Shortcut

- **An iPhone Shortcut plus a small server**, the same pattern as Unsnap. No app store, no account.
- **Share-sheet first, because iPhones don't let apps read WhatsApp or iMessage.** One tap when you say yes is honest and private: only what you share is read. Unofficial ways to read chats risk getting accounts banned.
- **Automations to cover what they can:** Mail and Message automations catch confirmation emails and incoming "see you at 6" messages, with a tap to confirm so nothing is added silently. WhatsApp has no trigger, so it stays share or screenshot.
- **The phone's own calendar, not Google sign-in.** Adding events through the Shortcut avoids OAuth and Google's review for apps that read Gmail.
- **Screenshots are read on the phone** (Extract Text from Image), so images never leave the device; only the text goes to the server.

## Making the Shortcut short

- **The server returns a calendar file (.ics) instead of the Shortcut adding events itself.** Building a Shortcut that loops through plans and adds each one takes about 25 actions to set up by hand. With a calendar file, iOS shows its own "Add All" screen with the alerts already set, so the Shortcut is 7 short steps.
- **Shortcuts can't be generated on Windows.** Importable shortcut files have to be signed on a Mac, so the fix was making the Shortcut tiny, and sharing it by iCloud link so nobody else has to build it.
- **The detailed version is kept** in the guide for anyone who wants to confirm plans one by one inside the Shortcut.

## Reminders

- **An alert 1 hour before every timed event**, set when the event is added, using the calendar's own alerts so it works offline.
- **Tasks with a deadline go to Reminders**, not the calendar.
- **Maybes are added as "Maybe: …"** so the morning summary shows what's still unconfirmed.

## AI

- **Groq, over Cohere, Mistral and OpenRouter.** The share sheet has to feel instant, and Groq is built for speed. Its free tier needs no card and allows public use; Cohere's free key isn't allowed for production apps.
- **Model: gpt-oss-20b**, with low reasoning effort for speed. If the model rejects that setting, the server retries without it.
- **Dates are resolved in code, not by the AI.** The model returns local wall-clock times; the server attaches the right UTC offset for that date (so a March event gets daylight-saving time) and formats a date string the Shortcuts app reads reliably.
- **Event links are read directly.** For a bare Luma, Partiful, Eventbrite or Meetup link, the server reads the page's own event details. Only those sites are fetched, so the server can't be used to fetch arbitrary pages.

## Name

- **Docket**, as in "what's on your docket today." Considered Said Yes, Count Me In, Lineup, Roundup and All In. All In was out because the All-In podcast dominates that name in tech.

## Docket as its own app

- **Most people don't use Apple Calendar**, and Android users can't use a Shortcut at all. So Docket became its own Home Screen app (like Life Rings) with a day-by-day view, styled after a reference with pastel cards, emoji and times.
- **Android gets the share menu directly:** an installed web app can register as a share target, so sharing a WhatsApp message to Docket needs no Shortcut.
- **No accounts, a private code instead.** Each person gets a random Docket code the first time they open the app; plans are saved under it in Upstash Redis, and the same code works on another device. Plans expire after 6 months without activity.
- **The iPhone Shortcut keeps working** with one change: its URL points to /api/plans with the code, which answers in the same shape as before.
- **Reminders inside the app come later.** Web push works on both platforms but is a bigger piece; for now each card has "Add to phone calendar" for an alert.
- **Proposals count as plans.** The first real test ("Let meet Saturday at 2:30 pm") found nothing, because the prompt only accepted confirmed plans. Now anything with a day or time counts, marked "maybe" if it's still a question.

## Fixes from testing on real chats

- **Shortcut fields must be variables, not typed words.** The first Back Tap tests sent the literal word "Message"; the fix was picking the variable from the bar. Worth knowing for anyone building the Shortcut by hand.
- **Weekdays come from the phone's local date, not UTC.** At 8:54 PM Thursday in California it's already Friday in UTC, which pushed "Saturday" a day early.
- **The AI gets a list of the next 14 days with weekdays,** plus a check in code: if the text names one weekday and the date doesn't match, the date moves to that weekday. Weekdays inside chat date headers ("Tue, Nov 3") are ignored, and dates written out in the text are never overridden.
- **gpt-oss-120b over gpt-oss-20b on Groq.** The smaller model misread cluttered screenshot text (a Saturday plan landed on a Wednesday); the larger one is still fast and costs fractions of a cent.
- **Screenshot clutter is ignored** ("Business chat", "Seen 7h ago", message timestamps), and usernames become names (muskannagarwal → Muskan Agarwal), with the first name in the title.
- **Relative times count from when the message was sent** if the screenshot shows it, and **plans that already happened aren't added**; the notification says so instead.
- **Duplicates are skipped:** same start time and same title or place means "Already on your Docket."
- **Light, Dark or Automatic** appearance, since the app followed the phone's dark mode and not everyone wants that.
- **Shared shortcuts ask for each person's code** with an import question, so nobody's plans land in someone else's Docket. Apple's Gallery doesn't take submissions, so the links live on the website and in the app.
- **Android screenshots are left for later.** Android shares text to Docket directly; reading shared images would need server-side text extraction.

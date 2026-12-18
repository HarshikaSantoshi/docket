# Setting up Docket on your iPhone

**Quickest way:** add the ready-made shortcuts.
- [Docket](https://www.icloud.com/shortcuts/37b40b237962418692333ff156155e5a): asks for your Docket code once (open the app → ⚙︎ → Copy code).
- [Docket Screen](https://www.icloud.com/shortcuts/e14d31ed468241d9b57d7b02008294ac): takes a screenshot and runs Docket. Set it to Back Tap → Double Tap.

The steps below are for building them yourself.

**Saving plans to the Docket app:** in either shortcut below, use `https://get-my-docket.vercel.app/api/plans` as the URL with POST, and add a third JSON field `code` with your Docket code (open the app → ⚙︎ → Copy code). Plans then show up in the app. The answer has the same shape, so the rest of the shortcut works unchanged.

**Back Tap (like Pluck):** make a tiny shortcut "Docket Screen": **Take Screenshot** → **Run Shortcut: Docket** (input: *Screenshot*). Then Settings → Accessibility → Touch → Back Tap → **Double Tap** → Docket Screen. On any chat (Instagram, Discord, Teams), double-tap the back of your phone.

Docket is three small pieces in the Shortcuts app:

1. **Docket**, the shortcut you share messages, screenshots and links to.
2. **Morning summary**, an automation that tells you what's on today.
3. **Optional automations** that catch confirmation emails and messages on their own.

If you run your own copy, replace `get-my-docket.vercel.app` below with your address.

---

## 1. The Docket shortcut (about 3 minutes)

This version does the hard work on the server: Docket sends back a calendar file, and your iPhone shows its own **Add All** screen with the 1-hour reminder already set.

Open **Shortcuts**, tap **+**, and name it **Docket**.

1. Tap **ⓘ** at the bottom → turn on **Show in Share Sheet**. Tap the first line, **Receive … from Share Sheet**, and choose **Text, URLs, Images, Rich Text** and **Safari web pages**. Set **If there's no input** to **Get Clipboard**.
2. Add **Get Images from Input** (input: *Shortcut Input*), then **Count** (*Images*).
3. Add **If** *Count* **is greater than** `0`:
   - Inside **If**: **Extract Text from Image** (*Images*), then **Set Variable** `Message`.
   - Inside **Otherwise**: **Get Text from Input** (*Shortcut Input*), then **Set Variable** `Message`.
4. Add **Current Date** → **Format Date** (Date Format **ISO 8601**, **Include ISO 8601 Time** on) → **Set Variable** `Now`.
5. Add **URL Encode** (*Message*) → **Set Variable** `Text`. Add **URL Encode** (*Now*) → **Set Variable** `When`.
6. Add **URL**: `https://get-my-docket.vercel.app/api/ics?text=` then insert *Text*, then type `&now=` and insert *When*.
7. Add **Open URLs**.

That's it. Share a message to Docket, and your iPhone opens the plans with **Add All**. Tap it, and they're on your calendar with alerts.

**Try it:** in Messages or WhatsApp, long-press a message where a plan was agreed → **Share** → **Docket**.

If nothing in the message is a plan, you'll see a short "No plans found" page instead.

<details>
<summary>Detailed version: confirm each plan inside the Shortcut</summary>


Open **Shortcuts**, tap **+**, and name it **Docket**.

**Let it appear in the Share menu**
1. Tap the **ⓘ** (details) button at the bottom and turn on **Show in Share Sheet**.
2. Back in the editor, tap the first line, **Receive … from Share Sheet**, and choose **Text, URLs, Images, Rich Text** and **Safari web pages**.
3. Set **If there's no input** to **Get Clipboard**. This lets you copy a message in iMessage, then run Docket from a widget or Back Tap.

**Read what was shared**

4. Add **Get Images from Input** (input: *Shortcut Input*).
5. Add **Count** (count: *Images*).
6. Add **If** → *Count* **is greater than** `0`.
   - Inside **If**: add **Extract Text from Image** (image: *Images*), then **Set Variable** → name it `Message`.
   - Inside **Otherwise**: add **Get Text from Input** (input: *Shortcut Input*), then **Set Variable** → `Message`.
7. End If.

**Send it to Docket**

8. Add **Current Date**, then **Format Date** → Date Format **ISO 8601**, and turn on **Include ISO 8601 Time**. Add **Set Variable** → `Now`.
9. Add **Get Contents of URL**:
   - URL: `https://get-my-docket.vercel.app/api/extract`
   - Method: **POST**
   - Request Body: **JSON**, with two **Text** fields: `text` = *Message*, `now` = *Now*

**Add each plan**

10. Add **Get Dictionary Value** → key `plans` in *Contents of URL*.
11. Add **Repeat with Each** (repeat with: *Dictionary Value*). Inside the repeat:
    1. **Get Dictionary Value** → key `line` in *Repeat Item*.
    2. **Choose from Menu**, prompt: *Dictionary Value* (the `line`), options **Add** and **Skip**.
    3. Under **Add**:
       - **Get Dictionary Value** → `kind` in *Repeat Item*.
       - **If** *Dictionary Value* **is** `reminder`:
         - **Get Dictionary Value** → `start_text` in *Repeat Item*, then **Get Dates from Input**.
         - **Add New Reminder**: title = `calendar_title` (from *Repeat Item*), due date = *Dates*.
       - **Otherwise**:
         - **Get Dictionary Value** → `start_text` in *Repeat Item*, then **Get Dates from Input** → **Set Variable** `Start`.
         - **Get Dictionary Value** → `end_text` in *Repeat Item*, then **Get Dates from Input** → **Set Variable** `End`.
         - **Add New Event**: title = `calendar_title`, start = *Start*, end = *End*, location = `location`, notes = `notes` (each from *Repeat Item*). Tap **Show More** and set **Alert** to **1 hour before**.
       - End If.
    4. Under **Skip**: nothing.
12. End Repeat.
13. Add **Get Dictionary Value** → `count` in *Contents of URL*. Add **If** *count* **is** `0` → **Show Notification** with `message` from *Contents of URL*.

**Try it:** in Messages or WhatsApp, long-press a message where a plan was agreed → **Share** → **Docket**.

---

</details>

---

## 2. Morning summary

1. In Shortcuts, open the **Automation** tab → **+** → **Time of Day**.
2. Set **8:00 AM**, **Daily**, and choose **Run Immediately**.
3. Tap **New Blank Automation** and add:
   1. **Find Calendar Events** where **Start Date is today**, sorted by **Start Date**, oldest first.
   2. **Repeat with Each** (*Calendar Events*): add a **Text** action with *Start Date* (tap it and set the format to **time only**) followed by *Title*.
   3. End Repeat, then **Combine Text** (*Repeat Results*) with **New Lines**.
   4. **Show Notification**, title `Today`, body *Combined Text*.

Events added as "Maybe: …" show up with that label, so you can see what's still unconfirmed.

---

## 3. Optional: catch confirmations automatically

How much an automation passes along varies a little between iOS versions, so test each one with a real email or message.

**Confirmation emails** (Luma, Partiful, ClassPass, studio bookings)

Your email account needs to be added to Apple's **Mail** app (Gmail accounts can be added in Settings → Mail → Accounts).

1. **Automation** → **+** → **Email**.
2. Set **Subject Contains** to `registered`. Make extra automations for `confirmed`, `RSVP` and `booking`.
3. Choose **Run after Confirmation**, so you get a tap-to-run notification.
4. Add **Run Shortcut** → **Docket**, with input *Shortcut Input*.

**Messages that confirm a plan** (iMessage and SMS)

1. **Automation** → **+** → **Message**.
2. Set **Message Contains** to a phrase like `see you`. Make extra ones for `works for me` and `tomorrow at`.
3. Choose **Run after Confirmation**, and add **Run Shortcut** → **Docket** with *Shortcut Input*.

WhatsApp has no automation trigger on iPhone, so share those messages with Docket directly, or take a screenshot and share that.

---

## Sharing your shortcut

In Shortcuts, long-press **Docket** → **Share** → **Copy iCloud Link**. Paste that link into `SHORTCUT_URL` near the bottom of `index.html` so the **Get the Shortcut** button works.

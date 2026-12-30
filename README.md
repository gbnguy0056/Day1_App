# Day 1

A planner for your whole day on one page: hours, habits, training, people, money, goals and a journal. Type anything into one line and it lands in the right place. For Android 8 and newer.

**[Download Day1.apk](https://github.com/gbnguy0056/Day1_App/raw/main/download/Day1.apk)** (version 1.0.0, under 1 MB)

<p>
  <img src="docs/day.png" width="200" alt="The day, hour by hour, with highlighted blocks">
  <img src="docs/money.png" width="200" alt="Money: saved, invested, spent and left this month">
  <img src="docs/goals.png" width="200" alt="Goals and deadlines with hours done and planned">
  <img src="docs/dark.png" width="200" alt="The day in dark mode">
</p>

*The people and amounts in these pictures are made up.*

## Install it

1. Open this page on your phone and tap **Download Day1.apk**.
2. Open the downloaded file. Android asks once to allow installs from your browser, because the app isn't from the Play Store. Allow it and tap Install.
3. Open Day 1, answer four quick questions, and allow notifications if you want reminders.

To update, download the new version the same way. It installs over the old one and your data stays.

If the app says your phone needs an update first, update **Android System WebView** in the Play Store.

## What it does

- **Day.** Plan today, tomorrow or any day of the week. Tap an hour to write in it, drag blocks to move them, and push everything back when you're running late.
- **Repeating blocks.** Set classes, gym or church once, on any days of the week.
- **Goals and deadlines.** Exams and assignments with a countdown, the hours you've done, and the hours you've planned.
- **Habits, training and people.** Streaks, a daily bodyweight session with timers, and who to catch up with.
- **Money, bills and owed.** Spending against a budget, saving goals, bills that move to their next date when paid, and who owes whom.
- **Journal and journey.** A page a day, a year of nightly logs, a vision board and a picture to share.
- **Reminders** for your next block, open habits, the nightly log, people, bills and deadlines. They ring with the app closed.

### The line that takes anything

| Type | What happens |
| --- | --- |
| `past paper 16:30 to 17:15` | Adds a block to the day you're looking at |
| `tomorrow call the bank 10:00` | Adds it to tomorrow |
| `gym every mon and wed 17:00` | Repeats every week |
| `spent 45 lunch` · `saved 350 emergency fund` | Logs money in the right category |
| `exam databases 14 feb` | Adds a deadline |
| `bill rent 1800 on the 1st` | Adds a monthly bill |
| `Neo owes me 200 for lunch` · `Neo paid me 100` | Tracks what's owed |
| `called Papa about the borehole` | Logs a talk with someone on your People list |
| `did reading` · `note: slept well` | Ticks a habit, or adds to the journal |

It shows what it understood before you tap Add, and everything can be undone.

## Settings

<p>
  <img src="docs/settings.png" width="200" alt="Colour and font settings">
  <img src="docs/backup.png" width="200" alt="Daily email backup settings">
</p>

- **Colours and fonts.** Seven colour sets, your own colours, light or dark, highlighter styles, five printed fonts, five handwriting fonts and four text sizes. Red ink, Archivo Narrow and Kalam are the default. Colours that would be hard to read are adjusted.
- **Sections.** Hide the parts you don't use.
- **PIN lock** for the journal, money and people.

### The daily backup email

Once a day, when there's internet, the app emails a full copy of your data to one address you approve.

1. In your Google Account, turn on 2-Step Verification, then create an [app password](https://myaccount.google.com/apppasswords). It lets Day 1 send mail without knowing your real password.
2. In Day 1, open **Settings → Backup**. Enter the Gmail address to send from, the app password, and the address to send to.
3. Type in the six-digit code that arrives. That approves the address. Nothing is sent anywhere before this.

Yahoo, iCloud and other providers that allow app passwords work too. Outlook.com and Hotmail no longer do. You can lock the attachment with a password, send only on Wi-Fi, or save a backup file by hand. To restore, open **Settings → Backup → Restore from a file** and pick the attachment.

## Your privacy

No account, no ads, no tracking. **Your data is never in this repository**: it stays in the app's private storage on your phone, except for backups you set up yourself.

- The page inside the app can't reach the internet at all. Only the code that sends your backup email can, and it goes straight from your phone to your mail provider over an encrypted connection.
- Your mail password is encrypted with a key held by the phone's own secure key store. It's never included in a backup.
- The PIN hides sections inside the app. It doesn't encrypt the data on the phone, so keep your phone's screen lock on too.

## For developers

The app is a web page (`app/src/main/assets`) inside a small Android shell (`app/src/main/java`), with no libraries.

| Part | What's in it |
| --- | --- |
| `js/data.js`, `js/rules.js` | The data, how it's saved, and everything worked out from it |
| `js/line.js` | The typing line |
| `js/actions.js`, `js/page.js`, `js/settings.js`, `js/theme.js` | Taps and forms, the page, settings, colours and fonts |
| `Store`, `Mail`, `Smtp`, `Crypt`, `Vault` | Files, the backup email, locked backups, the PIN |
| `Reminders`, `BackupJob`, `MainActivity` | Alarms, the daily job, the screen |

Open `index.html` through any local web server to work on the page in a browser. Build with `gradle assembleDebug` (JDK 17 or newer and the Android SDK).

Tests: `node tests/page_test.js` checks the page (needs Playwright), `sudo python3 tests/mail_test.py` checks the mail code against an encrypted mail server (needs aiosmtpd), and every push runs `tests/phone_test.py` on emulated Android 14 and 15 phones.

### Releasing a new version

1. Change `name` and `code` in `version.properties`. `code` must go up by at least 1. Change the version beside the download link too.
2. Push to `main`.

GitHub tests it, signs it and replaces `download/Day1.apk` if the repository has these two secrets, under **Settings → Secrets and variables → Actions**: `KEYSTORE_BASE64` (the signing key file, base64-encoded) and `KEYSTORE_PASSWORD`. Keep the signing key safe and out of this repository. Android only installs an update that is signed with the same key.

## Credits

Inspired by [day1-planner](https://github.com/wangu567/day1-planner) by wangu567. Fonts are under the SIL Open Font License; see `app/src/main/assets/fonts/LICENSES.txt`.

<p align="center">
  <img src="public/icons/icon-192.png" alt="Jeev logo" width="96" height="96">
</p>

<h1 align="center">Jeev</h1>

Jeev is a personal finance web app, built for the phone. It is a Progressive Web App (PWA): you open it in the browser and add it to your home screen. It tracks accounts, transactions, spending and credit cards, works offline, and syncs to your own database.

**Its main feature is automatic tracking.** Your bank already texts you every time money moves. An iPhone Shortcut forwards each of those SMS to your own Jeev, which turns it into a transaction with a clean merchant name, a category and a logo, so you never type an expense in by hand.

Built with Next.js (App Router, TypeScript, Tailwind), Neon Postgres, Neon Auth, Drizzle ORM, and an offline-first IndexedDB store. An optional Gemini key tidies merchant names, categories and logos.

**Jeev is made for people in Sri Lanka.** Amounts default to Sri Lankan rupees (LKR), times use Sri Lanka time, bank alerts are matched against Sri Lankan banks and their SMS sender names, and merchant names, categories and logos are tuned for places you actually shop (KOKO and Mintpay for buy-now-pay-later, Cargills, Keells, PickMe, Uber, local utilities and so on).

You run your own copy: your own database, your own sign-ins, your own address. **You do not need to install anything on your computer.** Fork the repository, create a free database, and host it on Vercel.

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/home.png" alt="Home: what is safe to spend today, spending against an even pace, and the next bills due"></td>
    <td width="33%"><img src="docs/screenshots/activity.png" alt="Activity: transactions by day, with one swiped right to show the delete button"></td>
    <td width="33%"><img src="docs/screenshots/wallet.png" alt="Wallet: bank cards and cash with their balances"></td>
  </tr>
  <tr>
    <td width="33%"><img src="docs/screenshots/insights.png" alt="Insights: spending by category, compared with last month, and a month-end forecast"></td>
    <td width="33%"><img src="docs/screenshots/trip.png" alt="A trip: its total, cost per day, and spending by category"></td>
    <td width="33%"><img src="docs/screenshots/recurring.png" alt="Recurring: subscriptions and instalments with what is still to be paid this month"></td>
  </tr>
</table>

<p align="center"><sub>Sample data. Names and logos belong to their owners and appear for identification only.</sub></p>

## Contents

- [What it does](#what-it-does)
- [What you need](#what-you-need)
- [Set it up (no install needed)](#set-it-up-no-install-needed)
  1. [Fork the repository](#1-fork-the-repository)
  2. [Create the database and sign-in (Neon)](#2-create-the-database-and-sign-in-neon)
  3. [Create two secrets](#3-create-two-secrets)
  4. [Host it on Vercel](#4-host-it-on-vercel)
  5. [Allow your address in Neon Auth](#5-allow-your-address-in-neon-auth)
  6. [Sign up](#6-sign-up)
  7. [Add it to your iPhone home screen](#7-add-it-to-your-iphone-home-screen)
  8. [Set up automatic tracking of bank SMS](#8-set-up-automatic-tracking-of-bank-sms)
  9. [Optional: AI help (Gemini)](#9-optional-ai-help-gemini)
  10. [Optional: add bank and card logos](#10-optional-add-bank-and-card-logos)
- [Teach Jeev your bank's messages](#teach-jeev-your-banks-messages)
- [Or let an AI assistant do it](#or-let-an-ai-assistant-do-it)
- [Keeping your copy up to date](#keeping-your-copy-up-to-date)
- [For developers: run it locally](#for-developers-run-it-locally)
- [Troubleshooting](#troubleshooting)
- [Banks and card networks](#banks-and-card-networks)
- [Merchants Jeev recognises](#merchants-jeev-recognises)
- [License](#license)
- [Trademarks and takedowns](#trademarks-and-takedowns)

## What it does

**Transactions**

- **Automatic tracking.** Bank SMS become transactions as they arrive. Ones Jeev is unsure about wait under **To review**.
- **Activity.** Every transaction by day, with filters by type and by date, month or year, and a search that covers merchants, amounts, notes, categories, accounts and trips.
- **Swipe to delete.** Swipe a transaction to the right and tap the bin. **Undo** brings it back.
- **Templates.** Save costs you often pay together, such as bus fare and lunch, and log them in one go. A new transaction lists them with the most used first, and you can search them. Hold the **+** button to pick one from a dial.

**Where your money goes**

- **Home.** What is safe to spend today: what your budgets have left, minus the bills still due, shared over the days left. A chart shows whether you are ahead of an even pace, then come your next bills, your cards and your latest transactions. Without a budget it shows what you have spent this month.
- **Insights.** Spending by category and merchant, a comparison with last month, a month-end forecast, money in and out, and any day, month or year you pick. Tap a category or merchant for its history.
- **Trips and events.** Give transactions a name like "Kandy trip" to see the total, the cost per day and the split by category. You can add everything from a range of days at once.
- **Budgets.** Weekly, monthly or yearly limits for one or more categories, with a marker for where even spending would be today.

**What you have and owe**

- **Wallet.** Bank accounts, cards and cash as a stack of cards. Credit cards show what you owe and what is left of the limit.
- **Balance check.** Enter what your bank says you have and see how far off Jeev is. It points to likely causes, such as an entry logged twice or one still waiting for review. You can then add what is missing or use the bank's figure.
- **Recurring.** Subscriptions and instalment plans, with what is due next and what is still to be paid this month.
- **Split a bill.** Turn on **Split this bill** on an expense, add the people sharing it, and divide it equally or type what each one owes. Each person goes straight into To receive, and only your own share counts as spending.
- **To receive and To pay back.** Money you lent or borrowed, including part payments. When you're paid, log it to the account it went into, as income or as your own money coming back.

**Your data**

- **Works offline.** Changes are saved on the phone first and synced when there is a connection.
- **Moves like an app.** Pages slide in and back, forms rise and can be swiped away, tabs remember where you were, and it opens from the phone without waiting for the network.
- **Face ID lock.** Ask for Face ID when you open the app, right away or after a few minutes out of sight. It is off until you turn it on in Settings. It hides the screen and does not encrypt the data on the phone.
- **Profile picture.** The circle at the top left opens Settings. It shows your initial until you add a picture, which stays on that device only.
- **Backup and export.** Save everything as an Excel file, or your transactions as a CSV. Restoring a backup only adds what is missing.
- **Your own copy.** Your data is in your own database, and API keys stay on the server.

## What you need

- A free **[GitHub](https://github.com)** account, to fork the code.
- A free **[Neon](https://neon.tech)** account. It provides the Postgres database and sign-in (Neon Auth).
- A free **[Vercel](https://vercel.com)** account. It hosts the app.
- A way to make two random passwords, such as your password manager's generator.
- An **iPhone** with the SMS messages from your bank. Automatic tracking runs through the iPhone's Shortcuts app, so it is part of the setup, not an extra. Android is not supported yet.
- Optional, for AI help: a free **Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey).

## Set it up (no install needed)

### 1. Fork the repository

Open <https://github.com/Shinvitiya/Jeev-Finance-Tracker> and press **Fork** to copy it to your own GitHub account. GitHub keeps a fork of a public repository public. That is fine: no data or secrets live in the repository (they live in Neon and Vercel). If you want a private copy, for example to add logos in step 10, see the private-copy steps there.

### 2. Create the database and sign-in (Neon)

1. In the Neon console, create a **project**. Pick the region closest to you.
2. Open the project's **Connect** dialog and copy two connection strings:
   - the **pooled** one (the host contains `-pooler`). This is your `DATABASE_URL`.
   - the **direct / unpooled** one (turn off "Connection pooling"). This is your `DATABASE_URL_UNPOOLED`. Table creation needs this one.
3. In the project, open **Auth** and enable **Neon Auth**. Copy its **Auth URL**. This is your `NEON_AUTH_BASE_URL`.
4. In the Auth settings, make sure **email and password** sign-in is on.

Keep this page open. You will paste these three values into Vercel next.

### 3. Create two secrets

Make two different random strings, each at least 32 characters, with your password manager or by running `openssl rand -base64 32` twice:

- one for `NEON_AUTH_COOKIE_SECRET`
- one for `JEEV_SECRET`, which encrypts each user's saved Gemini key. **Keep it safe.** If you change it later, saved Gemini keys can no longer be read and have to be entered again.

### 4. Host it on Vercel

1. In Vercel, choose **Add New → Project** and import your fork.
2. It is detected as Next.js. Leave the build settings alone.
3. Open **Environment Variables** and add these five, using the values from steps 2 and 3:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | the pooled Neon string |
   | `DATABASE_URL_UNPOOLED` | the direct Neon string |
   | `NEON_AUTH_BASE_URL` | the Neon Auth URL |
   | `NEON_AUTH_COOKIE_SECRET` | your first random string |
   | `JEEV_SECRET` | your second random string |

   Never put these in a variable whose name starts with `NEXT_PUBLIC_`. They are secrets and stay on the server.
4. Press **Deploy**.

The first production deploy **creates all the database tables for you**. The repository's `vercel.json` runs the migrations before the build, and runs them again on every later production deploy, so updates that change the database need no extra step. Preview deploys skip migrations.

### 5. Allow your address in Neon Auth

When the deploy finishes, copy your live address, for example `https://your-app.vercel.app`. In Neon, open **Auth** and add that address to the trusted or allowed origins, if your project has that setting.

### 6. Sign up

Open your live address, choose **Sign up**, and create your account. Your data lives on the device and syncs to your Neon database whenever you are signed in and online.

### 7. Add it to your iPhone home screen

1. Open your live address in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Open Jeev from the new icon and sign in. It now works like an app, including offline.

### 8. Set up automatic tracking of bank SMS

This is what Jeev is for, so do not skip it. Your iPhone sends each bank SMS to your own Jeev, which turns it into a transaction. It takes about ten minutes, once.

1. In Jeev, tap the circle at the top left to open **Settings**, then choose **Set up automatic tracking**.
2. Follow the four numbered steps on that page: create a token, copy the address, build the automations in the Shortcuts app (there is a step-by-step walkthrough), and test it with a pasted message.
3. Add your bank accounts under **Accounts** first, using the last four digits shown in your bank's alerts. A message is attached to an account only when the bank and digits match exactly one of them.

Only messages from recognised bank senders (see [Banks and card networks](#banks-and-card-networks)) are kept. A message Jeev cannot read is not thrown away. It is saved and listed under **Settings → Teach Jeev a message** so you can teach Jeev how to read it.

### 9. Optional: AI help (Gemini)

1. Create a key at [Google AI Studio](https://aistudio.google.com/apikey).
2. In Jeev, open **Settings → AI help** and paste it in. The key is encrypted with `JEEV_SECRET` before it is stored and never goes to the browser again.
3. **Settings → Tidy merchants** then shortens merchant names and fills in categories and logos. Without a key the rest of the app works the same, and that button stays greyed out.

### 10. Optional: add bank and card logos

Out of the box, Jeev shows each bank's and merchant's website icon (fetched when needed, through Google's favicon service), and shows card networks such as Visa as text. Jeev does not ship logo image files, because bank and card-network logos are trademarks of their owners. If you want the full logos on your cards and account lists, you can add them to **your own private copy**. If you skip this step, everything still works.

Read this first:

- Logos belong to their owners. Use them only in a copy that is for your own use, and **never publish them** in a public repository.
- Use official artwork from each brand's own press or brand-kit page, and follow its terms. Do not copy images from other apps.
- A fork of this public repository is public, and GitHub does not allow making it private. So your private copy must be a **new private repository** with a copy of the code pushed into it, as below.

**a. Make a private copy of the code.** Create an empty **private** repository on GitHub (no README, no licence). Then, on a computer with Git installed, run (replace `YOU` and `YOUR-PRIVATE-REPO`):

```bash
git clone https://github.com/Shinvitiya/Jeev-Finance-Tracker.git my-jeev
cd my-jeev
git remote set-url origin https://github.com/YOU/YOUR-PRIVATE-REPO.git
git push -u origin main
```

Then in Vercel, use this private repository for your project instead of the fork: open the project's **Settings → Git**, disconnect the old repository, and connect the private one. If you have not deployed yet, simply import the private repository in step 4.

**b. Add the logo files.** Create the folder `public/banks/` and save the images with exactly these names (the app looks for these paths; the file type must match):

| Where it shows | Files in `public/banks/` |
| --- | --- |
| Card networks (card corner and the card picker) | `visa.svg`, `mastercard.svg`, `networks/amex.svg`, `networks/unionpay.svg`, `networks/lankapay.png`, `networks/jcb.svg`, `networks/diners.svg`, `networks/discover.svg` |
| Account cards and card thumbnails (full bank logos) | `wordmarks/combank.svg`, `wordmarks/sampath.png`, `wordmarks/hnb-new.png`, `wordmarks/boc.svg`, `wordmarks/peoples.png`, `wordmarks/seylan.png`, `wordmarks/ntb.png`, `wordmarks/nsb.png`, `wordmarks/dfcc.svg`, `wordmarks/panasia.jpg`, `wordmarks/unionbank.png`, `wordmarks/cargillsbank.png`, `wordmarks/sanasa.jpg` (SDB Bank), `wordmarks/hsbc.svg`, `wordmarks/standardchartered.svg` |
| Small bank icons in lists (Commercial Bank and HNB) | `combank-icon.png`, `hnb.png` |

You do not need every file. Add only the ones you have: any file that is missing falls back on its own to the bank's website icon, its name, or the card network's name as text. To use a different file name or type, change the matching path in `src/components/logos.tsx`.

**c. Commit and deploy.** The folder is git-ignored on purpose, so add it by force and push to your private repository:

```bash
git add -f public/banks
git commit -m "Add logo files"
git push
```

Vercel deploys it automatically. Whether the folder exists is decided when the app is built, so no setting is needed.

To pick up later changes from the public project, add it as a second remote and rebase:

```bash
git remote add upstream https://github.com/Shinvitiya/Jeev-Finance-Tracker.git
git pull --rebase upstream main && git push
```

## Teach Jeev your bank's messages

Jeev cannot read every bank's SMS out of the box, because every bank words its alerts differently and the author does not have access to every bank's messages. If your bank is not in the ["read out of the box" table](#banks-and-card-networks), or your bank sends a kind of alert Jeev does not know, you teach it once. After that, Jeev reads every message that looks like the one you taught.

1. Make sure the SMS automation from step 8 is running, and add your account under **Accounts** (bank name plus the last four digits shown in the alerts).
2. Wait for a real alert from your bank. Messages Jeev cannot read appear in **Settings → Teach Jeev a message** under **Messages Jeev could not read**. You can also paste one in yourself.
3. Tap the message, or paste it into **Example message**.
4. If you have added a Gemini key (step 9), tap the button under the message and Gemini fills in the details. Without a key, fill them in by hand. Either way, check each value against the message:
   - **Bank**, for example `Sampath Bank`.
   - **What it is**: money spent, money received, transfer or refund.
   - **Amount** and **currency**, written exactly as in the message (for example `1,250.00` and `LKR`).
   - **Merchant or payer**, exactly as written in the message.
   - **Card or account last 4 digits**, if the message shows them. Optional, but it lets Jeev attach the transaction to the right account.
5. Tap save. Jeev only accepts the format if every value you entered really appears in the sample message, so a typo is caught instead of saved.
6. Earlier messages of the same shape that were stuck as unreadable are read straight away. New ones from now on arrive in **Activity** marked for review.

Tips:

- Teach one example per kind of alert. A card purchase, a salary credit, an ATM withdrawal and a transfer are different formats and each needs its own example.
- Messages read from a format you taught are always left for you to review first. Check the first few, then they are safe to trust.
- Wrong format taught? Remove it from **Formats Jeev knows** at the bottom of the same page and teach it again.
- Only add real messages to the sample. Messages with codes (OTP, PIN or password messages) are always ignored.
- If you teach a format for a bank not listed above, or a new kind of alert for a listed one, consider opening a pull request so everyone using Jeev benefits.

## Or let an AI assistant do it

If you use an AI assistant that can browse and run commands for you (Claude Code, Codex, Cursor, Gemini CLI and similar), you can give it the prompt below and it will walk through the setup with you. It is written so the assistant does the work it can and you do the account sign-ins, and so your secrets never end up in the chat or in Git.

Have these ready: a GitHub account, a Neon account and a Vercel account (and optionally a Gemini key). Then paste everything inside the box into your assistant.

```text
You are helping me set up my own copy of Jeev, an open-source personal finance web app for Sri Lankans (Next.js, Neon Postgres + Neon Auth, Drizzle, hosted on Vercel, optional Gemini). Repo: https://github.com/Shinvitiya/Jeev-Finance-Tracker. The goal is a live, working copy on Vercel using a fork of the repo. Nothing needs to be installed or run on my computer. Work step by step and tell me briefly what you did after each step. Read the repo's README.md first and follow it; if anything here disagrees with the README, tell me and use the README.

GROUND RULES
- Never print, log, commit or paste secrets (database URLs, auth secrets, JEEV_SECRET, API keys, tokens) into chat or Git. Never put any of them in a NEXT_PUBLIC_ variable.
- Do not sign in to my accounts for me, and do not ask me to paste passwords. When a step needs me to log in or click something on a website, stop, tell me exactly what to click, and wait for me to say it is done. If I have already logged in to a CLI (gh, neonctl, vercel) myself, you may use it.
- Ask before anything that costs money, deletes data, or publishes code. Do not create paid resources. Use free plans only.
- This is a setup task, not a coding task. Do not change application code unless something is broken, and tell me first.
- If something fails, show me the error in one or two lines, diagnose it, and fix it. Do not retry the same failing action more than twice.

STEP 1. FORK
Tell me to fork https://github.com/Shinvitiya/Jeev-Finance-Tracker to my own GitHub account (a fork of a public repo is public, which is fine because no data or secrets live in the repo), or run gh repo fork Shinvitiya/Jeev-Finance-Tracker --clone=false if I am logged in to gh. Never push to the original repository. Confirm the fork's address with me.

STEP 2. DATABASE AND SIGN-IN (NEON)
Guide me, or use neonctl if I have it logged in:
 a. Create a free Neon project in the region closest to me.
 b. Get two connection strings from the Connect dialog: the pooled one (host contains -pooler) for DATABASE_URL, and the direct, unpooled one (connection pooling off) for DATABASE_URL_UNPOOLED. Both must end with sslmode=require.
 c. Enable Neon Auth on the project, turn on email and password sign-in, and get the Auth URL for NEON_AUTH_BASE_URL.
Do NOT ask me to paste the connection strings into the chat. I will paste them directly into Vercel myself in step 4.

STEP 3. SECRETS
Tell me to generate two different random strings of at least 32 characters (my password manager's generator, or openssl rand -base64 32 if I have a terminal) for NEON_AUTH_COOKIE_SECRET and JEEV_SECRET. Do not generate them in chat. Warn me that JEEV_SECRET must be kept somewhere safe: changing it later makes saved Gemini keys unreadable.

STEP 4. HOST ON VERCEL
 a. In Vercel, Add New, Project, import my fork. Keep the default Next.js build settings.
 b. Before the first deploy, add exactly these five Environment Variables for Production, which I paste in myself: DATABASE_URL, DATABASE_URL_UNPOOLED, NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET, JEEV_SECRET. None are public. Check I added all five names and none are misspelled, by looking at the names only, never the values.
 c. Deploy. The repository's vercel.json runs the database migrations automatically before the production build, so I do not need to create tables by hand. If the build log shows a migration error, help me read it: the usual cause is DATABASE_URL_UNPOOLED being the pooled string or missing sslmode=require.
 d. When it is live, get the live address (for example https://my-jeev.vercel.app).

STEP 5. ALLOW THE ADDRESS IN NEON AUTH
Tell me to add the live address to Neon Auth's trusted or allowed origins, if the setting exists. Then have me open the live address, choose Sign up, create my account, and confirm I reach the home screen. If sign-in fails, check the Neon Auth origin setting and that all five Vercel variables are present (names only), then redeploy.

STEP 6. PHONE
Tell me, for iPhone: open the live address in Safari, tap Share, then Add to Home Screen, and sign in from the new icon.

STEP 7. AUTOMATIC SMS TRACKING (IPHONE). THIS IS REQUIRED, IT IS THE MAIN POINT OF JEEV
Your bank's SMS must reach Jeev automatically, so do not skip this or treat it as optional. The Shortcuts app on my iPhone has to be set up by me, so you cannot do it for me, but stay with me until it works:
 a. Tell me to add my bank accounts under Accounts first, with the bank name and the last four digits shown in my bank's alerts.
 b. Tell me to open Settings, then Set up automatic tracking in Jeev and follow its four numbered steps: create a token, copy the address, build the automations in the Shortcuts app (there is a step-by-step walkthrough inside Jeev), and test with a pasted message. Remind me the token is shown only once and must never be pasted into this chat.
 c. Ask me to send or wait for a real bank SMS and confirm a transaction appears in Activity. Do not finish until it does, or until we know why not.
 d. Explain that Jeev recognises many Sri Lankan banks' SMS sender names but only reads a few banks' message formats out of the box (Commercial Bank, HNB and People's Bank). If my bank is not one of them, or an alert shows up as unreadable, walk me through Settings, then Teach Jeev a message: I paste one real example of each kind of alert (card purchase, credit, ATM withdrawal and so on), check every value against the message, and save.
 e. Android is not supported yet. If I do not have an iPhone, tell me so plainly.

STEP 8. OPTIONAL: GEMINI (AI HELP)
Ask me if I want AI help. If yes: I create a key at https://aistudio.google.com/apikey. Do NOT ask me to paste it in the chat or into Vercel. Tell me to open my live Jeev and paste it myself under Settings, then AI help, where it is encrypted with JEEV_SECRET and stored on the server. Then tell me to try Settings, then Tidy merchants. Explain that without a key everything else still works.

STEP 9. OPTIONAL: BANK AND CARD LOGOS
Ask me if I want the full bank and card-network logos in my own private copy. Without them, Jeev works fine: it shows each bank's and merchant's website icon and shows card networks as text. If I say no, skip this step.
If yes, explain the rules first: logos are trademarks of their owners, so they are for my own private copy only and must never go into a public repository; I must use official artwork from each brand's own press or brand-kit page and follow its terms; do not scrape images from other apps or sites for me. A fork of a public repo is public and cannot be made private, so my copy must be a NEW PRIVATE repository, not the fork.
Then: (a) help me create an empty private GitHub repository (no README, no licence), clone the project, point origin at the private repository and push main there, then in Vercel disconnect the old repository and connect the private one (Settings, Git) and tell me when to click. (b) Tell me the folder to create, public/banks/, and the exact file names the app expects, which are listed in the README, step 10, and help me save the images I have under those names. Tell me I do not need every file: any missing one falls back to the bank's website icon or to text. (c) Run git add -f public/banks, commit and push to the private repository only, never to a public one. (d) Wait for the Vercel deploy and ask me to confirm the logos show on the Accounts page.
Before any push, show me the remote it will push to and check that it is my private repository.

FINISH
Give me a short summary: the live address, whether automatic tracking is working and which banks are taught, whether Gemini is set up, what I still need to do by hand, and where my secrets live (only Vercel's environment variables and my password manager, never in Git or chat). Remind me to back up JEEV_SECRET in a password manager.
```

Notes on the prompt:

- It keeps secrets out of the chat. You paste the Neon strings and the two random secrets straight into Vercel, and the Gemini key straight into Jeev's settings.
- Some steps always need you in a browser or on your phone: forking, creating the Neon project and enabling Neon Auth, importing the project in Vercel, creating a Gemini key, and building the Shortcut on your iPhone.
- The Neon and Vercel dashboards change over time. If the assistant's instructions don't match what you see, trust the screen and tell the assistant what you see.

## Keeping your copy up to date

On your fork's GitHub page, press **Sync fork**. Vercel redeploys automatically, and any new database migrations run as part of the production deploy.

## For developers: run it locally

You only need this if you want to change the code.

```bash
git clone <your fork>
cd Jeev
npm ci
cp .env.example .env.local   # then fill in the five variables, as in the Vercel table above
npm run db:migrate           # creates the tables, using DATABASE_URL_UNPOOLED
npm run dev                  # http://localhost:3000
```

Add `http://localhost:3000` to Neon Auth's trusted origins if it asks for them. Before sending changes, run:

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

Optional: `GEMINI_MODEL` overrides which Gemini model is tried first.

- `src/app/` has routes only: pages, layouts and API route handlers.
- `src/core/` has framework-free domain logic: money, dates, SMS parsing, account matching, credit cards, the merchant directory.
- `src/db/` has server-side database and Gemini code.
- `src/sync/` and `src/lib/` hold the offline store, sync and shared helpers.
- `src/backup/` is the Excel backup workbook format, and turning the app's data into one and back (**Settings → Backup and export**).
- `drizzle/` holds the SQL migrations. After changing `src/db/schema.ts`, run `npm run db:generate`, then `npm run db:migrate`. `vercel.json` applies them on production deploys through `npm run db:migrate:deploy`.
- `tests/` holds the unit tests.

## Troubleshooting

- **The first deploy fails during the build with a database error.** `DATABASE_URL_UNPOOLED` must be the direct (unpooled) string, not the one with `-pooler`, and both strings must keep `?sslmode=require`. Fix the variable in Vercel and redeploy.
- **Sign-in fails or loops on the live site.** Check that `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET` are set in Vercel, and that your live address is allowed in Neon Auth.
- **"Jeev's server is not set up to store keys yet".** `JEEV_SECRET` is missing or shorter than 24 characters in Vercel.
- **Changes do not show after deploying.** The app caches itself for offline use. Close and reopen it, or pull down to refresh.
- **Merchant tidying says Google is busy.** Gemini returned a temporary "high demand" error. Wait a minute and run it again.

## Banks and card networks

**Banks Jeev recognises.** When a message arrives from one of these sender names, Jeev knows which bank it is from and shows the bank's logo:

| Bank | Sender names Jeev recognises |
| --- | --- |
| Commercial Bank | `COMBANK`, `COMMERCIALBANK` |
| Sampath Bank | `SAMPATHBANK`, `SAMPATH` |
| Hatton National Bank (HNB) | `HNB`, `HATTONNATIONALBANK` |
| Bank of Ceylon | `BOC`, `BANKOFCEYLON` |
| People's Bank | `PEOPLESBANK` |
| Seylan Bank | `SEYLAN`, `SEYLANBANK` |
| Nations Trust Bank | `NTB`, `NATIONSTRUSTBANK` |
| National Savings Bank | `NSB`, `NATIONALSAVINGSBANK` |
| DFCC Bank | `DFCC`, `DFCCBANK` |
| HSBC | `HSBC` |
| Standard Chartered | `SCB`, `STANDARDCHARTERED` |
| Amana Bank | `AMANA`, `AMANABANK` |
| NDB Bank | `NDB`, `NDBBANK` |
| Pan Asia Bank | `PANASIA`, `PABC` |
| Union Bank | `UNIONBANK` |
| Cargills Bank | `CARGILLSBANK` |
| SDB Bank | `SDB`, `SDBBANK` |

**Card networks.** When you add a card you can pick Visa, Mastercard, American Express, UnionPay, LankaPay, JCB, Diners Club or Discover.

**Recognising a bank is not the same as reading its messages.** Every bank writes its SMS differently, and the author of Jeev does not have access to every bank's messages. Jeev ships with built-in readers for only a few formats:

| Bank | Messages read out of the box |
| --- | --- |
| Commercial Bank | Debit card purchases, incoming bank credits, ATM withdrawals, cash deposit machine confirmations |
| Hatton National Bank | Card purchase alerts, payments to your own credit card, cash deposits into a card |
| People's Bank | Account credit and debit alerts, including SLIPS credits (always left for you to review) |

For any other bank, or any other kind of message from these banks, you teach Jeev the format once. See [Teach Jeev your bank's messages](#teach-jeev-your-banks-messages).

## Merchants Jeev recognises

When a bank alert names a shop or service, Jeev swaps the raw SMS text (for example `KEELLS SUPER-NAWALA`) for a clean name, a category and a logo. It ships with a built-in directory of 155 Sri Lankan and common international vendors, listed here by category:

| Category | Vendors |
| --- | --- |
| Groceries | Keells, Cargills Food City, Arpico Supercentre, Spar, Glomark, Laugfs Super, Lanka Sathosa |
| Dining | KFC, Pizza Hut, Domino's, McDonald's, Burger King, Perera & Sons, Java Lounge, Barista, The Coffee Bean & Tea Leaf, Paan Paan, Ministry of Crab, Chinese Dragon Cafe, Caravan Fresh, PickMe Food, Uber Eats |
| Transport | PickMe, Uber |
| Fuel | Ceypetco, Lanka IOC, Sinopec, Shell (RM Parks), United Petroleum, Laugfs Fuel |
| Electronics | Abans, Singer, Softlogic, Singhagiri, Nanotek, Barclays Computers, Celltronics, Redline Technologies, iDealz, Laptop.lk |
| Clothing & fashion | Odel, Fashion Bug, Cotton Collection, NOLIMIT, House of Fashions, Thilakawardhana, Kelly Felder, Spring & Summer, Carnage, Avirate, Moose Clothing, Embark, Hameedia, Bata, DSI |
| Home & hardware | Damro, Lanka Tiles, Rocell |
| Pharmacy | Healthguard, Osu Sala, Union Chemists |
| Healthcare | Asiri Hospitals, Nawaloka Hospital, Lanka Hospitals, Durdans Hospital, Hemas Hospitals, Ninewells Hospital, Kings Hospital, The Central Hospital, eChannelling, Doc990 |
| Personal care & fitness | Spa Ceylon, Ramani Fernando Salons, Power World Gyms |
| Telecom | Dialog, SLT-Mobitel, Hutch, Airtel, Lanka Bell |
| Utilities | CEB, LECO, Water Board, Litro Gas, Laugfs Gas |
| Insurance | Ceylinco Insurance, Sri Lanka Insurance, AIA, Union Assurance, Softlogic Life, Allianz, HNB Assurance, Janashakthi |
| Travel | SriLankan Airlines, FitsAir, Emirates, Qatar Airways, Booking.com, Agoda, Airbnb, Expedia, Cinnamon Hotels, Jetwing Hotels, Shangri-La |
| Education | British Council, SLIIT, NSBM, IIT, Vijitha Yapa, Sarasavi Bookshop, M.D. Gunasena, Udemy, Coursera |
| Shopping | Daraz, Kapruka, Takas, Lassana Flora, Amazon, AliExpress, Temu, Shein, eBay |
| Subscriptions & software | Netflix, Spotify, YouTube, Google, Apple, Prime Video, Disney+ Hotstar, Microsoft, Adobe, Canva, OpenAI, Anthropic, Railway, Supabase, Vercel, GitHub, Cloudflare, DigitalOcean, Amazon Web Services, Google Cloud, Namecheap, GoDaddy, Cursor, Notion, Figma, Slack, Zoom, Dropbox |
| Buy now, pay later | Koko, Mintpay |
| Entertainment | Scope Cinemas, PVR Cinemas, Steam, PlayStation |

Vendors not on the list still work. With a Gemini key, **Settings → Tidy merchants** works out a clean name, category and logo for them, and you can correct any merchant yourself under **Settings → Merchants**. Your corrections are kept and win over both the directory and the AI. To suggest a vendor for the built-in list, add it to `src/core/merchant-directory.ts` and open a pull request.

## Notes

Money is stored as integer minor units, never floats.

## License

Jeev's code is open source under the [MIT License](LICENSE). It is a free, non-commercial project. It takes no payments or donations, and the author never collects or sees your financial data: each person runs their own copy with their own database.

## Trademarks and takedowns

All bank, card-network, merchant and other company names and logos that appear in Jeev (including the merchant directory and any icons shown in the app) belong to their respective owners. They are used only to identify the bank, network or merchant a transaction came from. Jeev is not affiliated with, endorsed by or sponsored by any of them, and the MIT License does not cover these names and logos.

This repository contains **no bank or card-network logo files**. In your copy, bank and merchant icons are fetched when needed from the brand's own website icon (through Google's favicon service), and card networks are shown as text. The folder `public/banks/` is ignored by git on purpose: if you run a private copy and want to add your own logo files there, see [step 10](#10-optional-add-bank-and-card-logos). The app uses them automatically, but please do not publish them.

If you own a name or logo shown here and want it changed or removed, please [open an issue](https://github.com/Shinvitiya/Jeev-Finance-Tracker/issues) and it will be removed promptly.

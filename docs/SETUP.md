# Setting up Ch-Ching

About 30 minutes, all in a browser. Steps 1 to 3 put the app online at **https://chching.roveloper.com**.
Steps 4 to 8 turn on accounts, sharing with your spouse and notifications.

The names used everywhere:

| What | Name |
| --- | --- |
| App | Ch-Ching |
| GitHub repo | `SolomonRowland/ch-ching` |
| Web address | `chching.roveloper.com` |
| Email | `chching@roveloper.com` |
| Supabase project | `ch-ching` |

The address and email leave out the hyphen on purpose. "chching" is easier to type and say than "ch-ching".

## 1. Create the repo

1. Open https://github.com/new
2. Owner **SolomonRowland**, Repository name `ch-ching`, description "One household budget for the two of us."
3. Pick **Public**. GitHub Pages hosts free sites from public repos only. Nothing private goes in the repo: the Supabase key that goes in later is the public "publishable" key, and the database rules keep each household's data to its own members.
4. Leave "Add a README", .gitignore and license **off** (the code already has them), and tap **Create repository**.
5. Tell Claude in this thread. Claude connects the repo, pushes the app and opens a pull request for you to merge.

## 2. Turn on GitHub Pages

After the pull request is merged into `main`:

1. Open https://github.com/SolomonRowland/ch-ching/settings/pages
2. Under **Build and deployment**, set Source to **Deploy from a branch**, pick **main** and **/ (root)**, then **Save**.
3. Under **Custom domain**, type `chching.roveloper.com` and **Save**. (The repo's `CNAME` file already says this.)

## 3. Point the subdomain at it

Do this where roveloper.com's DNS lives, the same place you added `deadline` before.

1. Add a record: Type **CNAME**, Name `chching`, Target `solomonrowland.github.io`, TTL automatic. If it's Cloudflare, set the cloud to **DNS only** (grey) so GitHub can issue the certificate.
2. Back on the Pages settings page, wait for "DNS check successful" (a few minutes, sometimes up to an hour), then tick **Enforce HTTPS**.
3. Open https://chching.roveloper.com. It runs right away in demo mode with sample numbers, before any account exists.

## 4. Create the email chching@roveloper.com

This address is the app's "from" and contact address. It signs the push notifications and, later, the sign-in emails. It doesn't need its own paid mailbox. A forward to your own inbox is enough.

Pick the line that matches where roveloper.com's email is hosted. If you're not sure, the MX record in the DNS settings from step 3 tells you (`google.com` = Google, `outlook.com` = Microsoft, `mx.cloudflare.net` = Cloudflare, none = no email yet).

- **Google Workspace:** Admin console > Directory > Users > your user > **Alternate email addresses** > add `chching`. Free, and mail lands in your inbox. To send *as* it, Gmail > Settings > Accounts > **Send mail as** > add it.
- **Microsoft 365:** Admin center > Teams & groups > Shared mailboxes > **Add a shared mailbox** named Ch-Ching, address `chching@roveloper.com`, and add yourself as a member. Shared mailboxes are free.
- **Cloudflare, or no email yet:** Cloudflare dashboard > roveloper.com > **Email > Email Routing** > Get started. Add the custom address `chching` and forward it to your own email, confirm the email Cloudflare sends, and let it add its MX records. Free.
- **Another host (GoDaddy, Namecheap, Squarespace):** look for "email forwarding" in the domain settings and forward `chching@` to your own email.

Send a test email to chching@roveloper.com to check it arrives.

## 5. Create the Supabase project

1. Go to https://supabase.com/dashboard and sign in (the same account as Deadline and Tend is fine). On the free plan you can have two active projects; if you already have two, pause an unused one or upgrade first.
2. Tap **New project**. Name it `ch-ching`, set a strong database password (save it in your password manager), and pick **East US** or the region closest to you.
3. Tap **Create new project** and wait about 2 minutes.

### 5a. Create the database
1. Open **SQL Editor > New query**.
2. Open https://github.com/SolomonRowland/ch-ching/blob/main/supabase/schema.sql, tap **Copy raw file**, paste it all in, and tap **Run**. It should say "Success. No rows returned." It's safe to run again.

### 5b. Point sign-in emails at the app
1. Open **Authentication > URL Configuration**.
2. Set **Site URL** to `https://chching.roveloper.com/`
3. Under **Redirect URLs**, add `https://chching.roveloper.com/**` and save.

### 5c. Send sign-in emails from chching@roveloper.com (optional, do it later)
Supabase's built-in email sends only a few emails an hour and comes from a Supabase address. That's fine for two people.
When you want it from your own address:
1. Make a free account at https://resend.com, **Domains > Add domain** `roveloper.com`, and add the DNS records it lists in the same DNS settings as step 3. Wait for "Verified".
2. **API Keys > Create**, and copy the key.
3. In Supabase, **Authentication > Emails > SMTP Settings**: turn on custom SMTP, Sender email `chching@roveloper.com`, Sender name `Ch-Ching`, Host `smtp.resend.com`, Port `465`, Username `resend`, Password = the API key. Save.

### 5d. Connect the app to the project
1. Open **Project Settings > API Keys** (or **Connect** at the top of the dashboard).
2. Copy the **Project URL** (like `https://abcd1234.supabase.co`) and the **Publishable key** (starts with `sb_publishable_`). Never the secret key.
3. Send both to Claude in this thread, and they'll be put in `js/config.js`. After that's on `main`, the live app switches from demo to real accounts in a minute or two.

## 6. Turn on notifications (server side)

Ch-Ching sends: bills due tomorrow, a category at 80% and over budget, the monthly statement check, and a heads-up when a savings plan falls short.
The red number on the app icon is the count of unread ones. You'll need `push-keys.md` from this project's files. Don't put those keys in the repo.

**a. Add the secrets.** Supabase > **Edge Functions > Secrets**. Add these four from `push-keys.md`: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:chching@roveloper.com`), `CRON_SECRET`. Save.

**b. Deploy the function.**
1. **Edge Functions > Functions > Deploy a new function > Via Editor**.
2. At the bottom left, set **Function name** to exactly `notify` before deploying (it can't be renamed later).
3. Open https://github.com/SolomonRowland/ch-ching/blob/main/supabase/functions/notify/index.ts, tap **Copy raw file**, replace everything in the editor with it, and tap **Deploy function**.
4. On the function's **Details** page, turn **off** "Verify JWT with legacy secret" and save. The schedule uses its own secret instead.

**c. Start the schedule.** **SQL Editor > New query**, paste the filled-in schedule from `push-keys.md` (Claude fills in the project ref once you send the URL), and **Run**. It runs every hour and sends each person's notices at the hour they pick in the app (8 AM by default).

## 7. Install it on your phones

1. Open https://chching.roveloper.com in **Safari**.
2. Tap **Share > Add to Home Screen**. Notifications and the icon badge on iPhone only work from the Home Screen icon.
3. Open it from the Home Screen, tap **Create account**, then fill in **Start our household** and tap **Start it**. It fills in starter categories you can rename.
4. Gear > **Notifications** > **Turn on notifications**, and allow them.

## 7b. Set up your money (5 minutes)

1. **Accounts:** on Home, under Accounts, tap **Add**. Add each place money sits (Resource Bank checking, Resource Bank savings, Ally investments, cash in the safe) with what's in it today. Turn on **Spend from this by default** for checking and **Deposit here by default** for the account paychecks land in.
2. **Paychecks:** Budget tab > Recurring income and bills > **Add** > Income. For example, TRC paycheck, $1,300, Weekly, first date this Friday, goes into Checking. It logs itself every Friday from then on.
3. **Bills you pay yourself:** add the bill, pick **I pay it**, then fill in the earliest pay date, a reminder date and when late fees start.
4. **Bills every 3 months** (like the Waterman city bill): How often **Every 3 months**, first date = the next due date, then turn on **Save up for it**.

## 8. Invite your spouse

1. Gear > **Household and sharing** > **Make an invite code**, and text them the 8-character code. Codes work once and last 14 days.
2. On their phone: steps 1 to 3 above, but tap **Join with an invite code** instead of starting a new household.
3. You both see and edit the same budget. Changes show on the other phone within a second or two, and work offline until the phone reconnects.

## The monthly statement check

Every month, on Home, a "statement check" card for last month shows up until last month is checked off, and a reminder goes out on the 1st, 4th, 7th and so on.

1. Download last month's statement from Resource Bank online banking as **CSV** (it usually sits under Account > Download or Export).
2. In Ch-Ching, tap the card (or gear > Import a statement) and pick the file.
3. Each bank line is matched to an entry with the same amount within 3 days. Unmatched lines can be added in one tap, and **Remember this** teaches it a rule for next time ("CASEY'S" is always Fuel).
4. Tap **Finish** to mark the month reconciled.

The import reads the common CSV shapes (one Amount column, or separate Debit and Credit). Once you share a real Resource Bank statement, it'll be tuned to that exact format. Excel and PDF come after that.

## Releasing a new version

Bump `APP_VERSION` in `js/app.js`, `version` in `version.json` and the cache name in `sw.js`. Open apps compare `version.json` with their own version and show a dot on the gear when there's an update. If `supabase/functions/notify/main.ts` changed, run `npm run build:functions` and redeploy `notify`.

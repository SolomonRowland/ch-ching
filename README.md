# Ch-Ching

*Hear it before you spend it.* One household budget for the two of us. A phone-first web app at **https://chching.roveloper.com**.

- **Home:** what's left this month, bills coming up, and the monthly statement check.
- **Budget:** your own categories, each with a fixed amount, a percent of income, or a formula (`take * 10%`, `avg3 + 50`).
- **Accounts:** checking, savings, investments, cash. Each has a balance, the bank's website and phone, and expenses come out of one while income goes into one. Move money between them.
- **Expenses:** log spending and income, plus recurring bills and paychecks (weekly to yearly). Paychecks and auto-pay bills log themselves on their dates.
- **Bills you pay yourself:** earliest pay date, due date, late fee date and your own reminder, with a Pay button on Home.
- **Save-up bills:** for bills every 3 or 6 months, set a little aside each month and pay from what's saved.
- **Reports:** week, month, quarter and year.
- **Project next month:** next month's income, bills and likely spending from the last 3 months.
- **Can we afford it?** Pick an amount and a date. It shows (projected income minus projected spending) times months, plus what's saved, against the cost.
- **Statement import:** a monthly task that matches the bank's CSV to your entries and adds what's missing.
- **Notifications** with a count on the app icon. Shared live between two phones, and works offline.

Setup steps (repo, subdomain, email, Supabase, notifications): [docs/SETUP.md](docs/SETUP.md).

## How it's built

No build step. Plain HTML, CSS and JavaScript served by GitHub Pages. Supabase handles sign-in, the Postgres
database (every table is limited to members of the household by row-level security) and one Edge Function that sends
notifications on an hourly schedule. With no Supabase settings in `js/config.js`, the app runs in demo mode with sample data.

| Path | What |
| --- | --- |
| `js/money.js` | all the math: schedules, budgets, formulas, projection, afford, reports, CSV and reconcile |
| `js/cloud.js` | Supabase sign-in, sync with an offline outbox, live updates, push |
| `js/app.js` | the screens |
| `supabase/schema.sql` | tables, access rules and invite functions |
| `supabase/functions/notify/` | the notification sender (`main.ts` is the source; `index.ts` is built from it) |

## Commands

```
npm start              # serve on http://localhost:8766
npm test               # math and notification tests
npm run test:app       # walk every screen in a headless browser (server must be running)
npm run test:db        # access rules against a local Postgres
npm run build:functions  # rebuild supabase/functions/notify/index.ts after editing main.ts or money.js
npm run icons          # redraw the PNG icons from icons/logo.svg
```

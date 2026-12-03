# Ora

**Your salon, booked.** Ora gives every beauty salon its own branded online booking page, so clients book in 30 seconds and get a WhatsApp reminder, without the owner answering DMs all day.

## Start the project (3 commands)

You need [Node.js](https://nodejs.org) 20.19 or newer. Then, in this folder:

```bash
npm install
npm run db:migrate
npm run dev
```

> On Windows PowerShell, if `npm` is blocked ("running scripts is disabled"), type `npm.cmd` instead of `npm`.

- Ora's landing page: http://localhost:5173. Click **Create your salon page** to register a test salon.
- Health check: http://localhost:3001/health → `{"status":"ok","database":"ok","chat":"free"}`
- Tables: `npm run db:studio` opens Prisma Studio (the database file is `backend/dev.db`)

## What you can do

- **Salon owners:** register, add services and prices, team and working hours, opening hours, booking rules, colours, logo and cover photo, FAQ. Then publish the booking page and manage bookings and clients.
- **Clients:** open the salon's link (e.g. http://localhost:5173/your-salon), book with name + phone, cancel or change the time with their link, and ask the chat box. Available in Albanian, Macedonian and English.

More in [`docs/product-v1.md`](docs/product-v1.md).

## AI chat box (optional)

The chat box works **for free** without any setup: it answers common questions from the salon's services, hours, rules and FAQ.

To let Claude answer instead:

1. Create an API key at [console.anthropic.com](https://console.anthropic.com) → **Settings → API keys** (AI answers cost a little per message, so add credit under **Billing**).
2. Log in to the dashboard → **Chat box & FAQ → AI settings**, paste the key, choose a model, and click **Save & test connection**. You should see "Connected. The key works and this model is available." This box only appears when running on your own computer.
   *Or* put it directly in `backend/.env`: `ANTHROPIC_API_KEY="sk-ant-..."` and restart.

The key is stored only in `backend/.env`, which is in `.gitignore` and is never uploaded to GitHub.

**Cost protection** (same box): a **monthly budget** (default $20 for all salons together; AI stops before it could go over, then free answers until next month), plus limits of **10 AI answers per client per hour, 30 per day, and 100 per salon per day**. After a limit, clients still get free answers. Test it without spending money: `node backend/scripts/test-ai-budget.js`.

## Docs

Everything about the product is in [`docs/`](docs/): [business](docs/business.md), [brand book](docs/brand-book.md), [rules and flows](docs/rules-and-flows.md), [stack](docs/stack.md), [data model](docs/data-model.md), [what's built](docs/product-v1.md).

# CLAUDE.md: Ora

Ora is a booking system for beauty salons in North Macedonia and Kosovo: each salon gets its own branded booking page. It's a student project ("Rapid AI Development" course) by Ardiana.

## Rule #1: read `docs/` before you change anything

- `docs/business.md`: problem, market, pricing, interviews
- `docs/brand-book.md`: colours, fonts, logo, tone of voice (use exactly these)
- `docs/rules-and-flows.md`: roles, 3 flows, 13 business rules, what v1 will NOT do
- `docs/stack.md`: the stack and why
- `docs/data-model.md`: tables, relations, diagram
- `docs/product-v1.md`: what is built now, and where it differs from the Weekend 1 plan
- `docs/flow-1.md`: the main flow (client books → staff/owner see it), endpoints, roles, access table

## Working rules

- Don't overwrite or reword Ardiana's Weekend 1 docs (`business.md`, `brand-book.md`, `rules-and-flows.md`) unless asked. Add new files instead.
- Keep attribution honest: the docs were drafted by Ardiana with Claude as a thinking partner.
- Ask before pushing to GitHub. Check that the 3 start commands still work before saying something is done.
- Customisation per salon happens through settings (database), never custom code per salon.
- **Every `/api` endpoint is closed by default** (middleware in `src/app.js`); only sign up/in/out, `/auth/me` and `/api/public/*` are open. Every router declares its role with `requireRole(...)`.
- Every owner query must be limited to `req.salon.id`; every staff query to `req.user.id`. Someone else's id answers 404.
- Brand (Ora's own pages and the dashboard): Plum `#3D1E4F` text, Coral `#FF6B5B` buttons **with Plum text (never white)**, Cream `#FFF7F0` background. Fraunces SemiBold for headings, DM Sans for body. Use the CSS variables in `frontend/src/index.css`. Salon booking pages use the salon's own colours (`--salon-*` variables, readable text colour chosen by `textOn()`).
- Salon types: a salon picks one or more at sign-up (`Salon.categories`, e.g. `"hair,nails"`). Ids must match `backend/src/lib/categories.js` and `frontend/src/categories.js`. Never hard-code nail examples: use the salon's own types.
- Design system: tokens in `frontend/src/index.css` (plum-deep, soft shadows, radius), building blocks in `ui.css` (`.card`, `.btn`, `.btn--dark`, `.chip`, `.eyebrow`, `.suggest`). Use `textOn()` for text on salon colours (it picks the higher-contrast option, so coral gets plum text).
- Client-facing pages are in Albanian, Macedonian and English (`frontend/src/i18n.jsx`). The dashboard is English for now.
- Explain important decisions in plain words (Ardiana is learning).
- On Windows, VS Code can save an old open copy of a file over newer changes. Ask Ardiana to close files you're about to edit.
- Never put an API key in code, the database or the browser. It lives only in `backend/.env`.

## Stack

- **Front end:** React 19 + Vite + React Router, JavaScript (`frontend/`)
- **Back end:** Node.js + Express 5, JavaScript, ES modules (`backend/`)
- **Database:** SQLite file `backend/dev.db` (gitignored) via **Prisma 7.10.1** with the `@prisma/adapter-better-sqlite3` driver adapter
- **Sign-in:** Passport.js (passport-local) + express-session; bcrypt password hashes; sessions in the `Session` table (`lib/sessionStore.js`); httpOnly cookie `ora_session`
- **Roles:** owner (signs up), staff (login created by their owner), admin (seed only). Clients have no account.
- **Chat box:** free keyword answers by default; Claude via `@anthropic-ai/sdk` when `ANTHROPIC_API_KEY` is set
- **Monorepo:** npm workspaces; `concurrently` runs both dev servers; Vite proxies `/api` and `/uploads` to the back end

## Folder layout

```
ora/
├─ docs/                         product docs (Weekend 1) + stack, data model, product-v1
├─ frontend/src/
│  ├─ App.jsx                    all routes
│  ├─ api.js                     fetch helper, dates, euro(), textOn()
│  ├─ i18n.jsx                   sq / mk / en texts for client pages
│  ├─ categories.js              salon types (hair, barber, nails, ...) + suggested services per type
│  ├─ pages/Landing.jsx          Ora's landing page
│  ├─ pages/Auth.jsx             register + login
│  ├─ auth.jsx                   useAuth() + <RequireRole> (front-end page guards)
│  ├─ pages/dashboard/           owner dashboard (bookings, services, team, hours, page, rules, chat, clients)
│  ├─ pages/staff/Staff.jsx      staff: My day, My time off
│  ├─ pages/admin/Admin.jsx      admin: all salons, pause/unpause
│  ├─ pages/SalonPage.jsx        public booking page  /:slug
│  ├─ pages/ManageBooking.jsx    client cancel/reschedule  /b/:token
│  └─ components/                BookingFlow, ChatWidget, WeekEditor
├─ backend/
│  ├─ src/app.js                 Express app: session, Passport, closed-by-default gate, routes, errors
│  ├─ src/server.js              starts app.js
│  ├─ src/routes/auth.js         register, login, logout, me
│  ├─ src/routes/owner.js        dashboard API (owner only) + local AI settings
│  ├─ src/routes/staff.js        staff's own calendar and time off (staff + owner)
│  ├─ src/routes/admin.js        all salons, pause/unpause (admin only)
│  ├─ src/routes/public.js       booking page, slots, bookings, manage link
│  ├─ src/routes/chat.js         chat box endpoint
│  ├─ src/lib/booking.js         free slots + booking rules (rules 2–6, 8, 11)
│  ├─ src/lib/chatbot.js         free answers + Claude answers + connection test
│  ├─ src/lib/                   auth, http (validation), time (time zones), slug, rateLimit, envFile
│  ├─ prisma/schema.prisma       data model (source of truth)
│  ├─ prisma/migrations/         committed migrations
│  ├─ prisma/seed.js             demo salon + test logins (runs in db:migrate)
│  ├─ tests/                     node:test tests (temp database per file)
│  ├─ uploads/                   logos and cover photos (gitignored)
│  └─ .env.example               settings template (copied to .env)
├─ package.json                  workspaces + scripts + allowScripts
└─ CLAUDE.md
```

## Commands (from the repo root; on Windows PowerShell use `npm.cmd`)

```bash
npm install          # install everything (creates backend/.env, runs prisma generate)
npm run db:migrate   # apply migrations → backend/dev.db, prisma generate, seed demo data
npm run dev          # front end http://localhost:5173, back end http://localhost:3001
```

Other commands:

- `npm test`: automated tests (double booking 409, signed out 401, wrong role 403, other salon 404)
- `npm run db:seed`: re-create the demo salon and test logins (safe to repeat)
- `npm run db:studio`: browse the tables in Prisma Studio
- `npm run db:migrate:new --workspace backend -- --name <change>`: after editing `schema.prisma`, create a new migration (dev only)
- `npm run build`: production build of the front end

## AI chat box

- Without a key: free answers (keywords in sq/mk/en + the salon's FAQ). Costs nothing.
- With a key: Claude answers using ONLY the salon's data (`systemPrompt()` in `chatbot.js`). If the call fails, free answers are used.
- Key + model are set in `backend/.env` (`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`), or in the dashboard under **Chat box & FAQ → AI settings**. That box only works locally (`NODE_ENV` not production and request from 127.0.0.1), because the key belongs to Ora, not to the salons. "Test connection" calls `models.retrieve` (free).
- **Cost protection** (`lib/aiBudget.js`): monthly budget `AI_MONTHLY_BUDGET_USD` (all salons; stops *before* an answer could pass it, using a worst-case estimate), per-visitor limits `AI_LIMIT_PER_VISITOR_HOUR` / `_DAY` (by IP), per-salon `AI_LIMIT_PER_SALON_DAY`. Over a limit = free answer with a `reason`, never an error. Spend per month is stored in the `AiSpend` table (micro-dollars). Prices are in `PRICES`; update them when models or prices change.
- Test the protection without spending money: `node backend/scripts/test-ai-budget.js` (fake API server + a copy of the database). **Never run tests that send real chat messages while a real key is set** without asking Ardiana: they cost her money.

## Gotchas

- **Prisma 7: `prisma migrate dev` does NOT regenerate the client.** Our `db:migrate` scripts run `prisma generate` afterwards. If you see "Unknown argument" errors from Prisma, run `npx prisma generate` in `backend/`.
- Prisma packages are pinned to exactly `7.10.1` (npm `latest` for `prisma` was an 8.0 RC). Keep CLI and client on the same version.
- With a nested `create` (e.g. `workingHours: { create }`), link relations with `connect`, not a plain `salonId`.
- npm 11 blocks dependency install scripts. `prisma`, `@prisma/engines` and `better-sqlite3` are approved in `allowScripts` (root `package.json`), pinned to versions. When you upgrade them, run `npm approve-scripts <pkg>` again.
- If `better-sqlite3` says "Could not locate the bindings file", run `npm rebuild better-sqlite3`.
- Rate limits are in memory (`lib/rateLimit.js`): booking 10/hour, chat 30/hour, login 10/15 min per visitor. Restarting the server resets them.
- Test logins (seed): `admin@ora.test`, `owner@ora.test`, `staff@ora.test`, password in `prisma/seed.js` / README.
- Changing sign-in code signs everyone out (sessions are server-side); `node --watch` may crash mid-edit, then touch `src/server.js`.
- Times: the database stores UTC; salons use local time (`Europe/Skopje`). Convert with `lib/time.js`.

## Not built yet

WhatsApp/email reminders (rule 9, fields exist), staff sign-up by invitation link, paying for subscriptions (rule 11 pausing is supported by `subscriptionStatus`), deleting salon data after 30 days (rule 12).

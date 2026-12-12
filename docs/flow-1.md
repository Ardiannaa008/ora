# Flow 1: A client books a free time slot

**In one sentence:** a client opens the salon's page, picks a service, a person and a free time, and books it with name + phone; the staff member and the owner see the booking in their calendar and mark it done or no-show.

Without this flow, Ora is useless: it's the reason a salon pays for it (Flow 2 in [`rules-and-flows.md`](rules-and-flows.md)).

## Roles in this flow

| Role | Signs in? | What they do in Flow 1 |
|---|---|---|
| **Client** | No (by design) | Books, then cancels or moves their own booking with a secret link |
| **Staff** | Yes | Sees **their own** bookings, marks them done / no-show, adds walk-ins to their own calendar |
| **Owner** | Yes | Sees **all** bookings of their salon, marks done / no-show / cancelled, adds walk-ins for anyone |
| **Admin** | Yes | Not part of the daily flow; can pause an unpaid salon (then step 1 shows "call us") |

**Why clients don't sign in:** the salon interviews and `rules-and-flows.md` say clients must book "in 30 seconds" with no account, only name + phone (rule 8). So the client steps use a short, explicit list of **public** endpoints. Everything else is **closed by default** (see "Access" below). A client can only open their own booking through the secret link from their confirmation (a 32-character random token), so changing an id in the address never shows someone else's booking.

## Steps

| # | Who | Screen | What happens | Endpoint | Business rules |
|---|---|---|---|---|---|
| 1 | Client | Salon page `/:slug` (e.g. `/studio-ora-demo`) | Sees the salon's services, prices, hours, FAQ, in sq/mk/en | `GET /api/public/salons/:slug` | Unpublished page → 404 (only the owner can preview it); paused salon → "Online booking is paused, call us" (rule 11) |
| 2 | Client | Same page, booking card | Chooses a **service** (sees price and duration) | (data from step 1) | Rule 10: the price shown is the price paid in the salon |
| 3 | Client | Booking card | Chooses a **person** or "anyone available" (only people who do that service) | (data from step 1) | |
| 4 | Client | Booking card: day strip + time buttons | Sees **only free times** and picks one | `GET /api/public/salons/:slug/slots?serviceId&staffId&date` | Rule 3: at most 60 days and at least 1 h ahead; rule 4: duration + 10-min buffer; staff working hours, opening hours, time off and existing bookings are all respected |
| 5 | Client | Booking card: details form | Enters **name + phone** (email optional, separate marketing box unticked) | | Rule 8: phone required, 8–15 digits; rule 13: marketing only with a separate tick |
| 6 | Client | Booking card | Confirms. The slot is locked immediately | `POST /api/public/salons/:slug/bookings` | **Rule 2: a slot can never be double-booked** (checked again inside a database transaction, 409 if taken); rule 5: blocked after 2 no-shows (403); rule 6: max 3 upcoming bookings (400); rate limit 10 attempts/hour |
| 7 | Client | Confirmation | Sees the booking and the **manage link** `/b/:token` | (response of step 6) | |
| 8 | Staff | "My day" `/staff` | Sees the new booking in **their** calendar | `GET /api/staff/bookings?from&days` | Only bookings where `staffId` = the signed-in user |
| 8 | Owner | "Bookings" `/dashboard` | Sees it in the salon calendar | `GET /api/owner/bookings?from&days` | Only bookings of the owner's salon |
| 9 | Staff / Owner | Same screens | After the appointment: **Done** or **No-show** | `PATCH /api/staff/bookings/:id` / `PATCH /api/owner/bookings/:id` | Rule 5: no-shows are counted; at 2 the client can't book online any more (the owner can unblock under Clients) |
| (extra) | Client | Manage page `/b/:token` | Cancel or move the booking | `GET /api/public/bookings/:token`, `POST …/cancel`, `GET …/slots`, `POST …/reschedule` | Rule 1: free until 24 h before (salon can set 2–48 h); later → 403 "please call the salon" |
| (extra) | Staff / Owner | `/staff` / `/dashboard` | Add a walk-in or phone booking | `POST /api/staff/bookings` / `POST /api/owner/bookings` | Same rule 2 (no double booking); rule 3's "1 h ahead" doesn't apply to the salon itself |

The result is saved in the **Booking** table (status `confirmed` → `done` / `no_show` / `cancelled`), linked to the **Client** (found by phone per salon), **Service**, staff **User** and **Salon**. See [`data-model.md`](data-model.md).

## Sign up and sign in

| Action | Screen | Endpoint |
|---|---|---|
| Sign up (a new salon + its owner, incl. what the salon offers) | `/register` | `POST /api/auth/register` → 201 and signed in |
| Sign in (owner, staff, admin) | `/login` | `POST /api/auth/login` → each role goes to its home: owner `/dashboard`, staff `/staff`, admin `/admin` |
| Sign out | button in every signed-in area | `POST /api/auth/logout` |
| Who am I | (used by the front end) | `GET /api/auth/me` |

- Library: **Passport.js** (local strategy). Passwords are hashed with **bcrypt**. Sessions are stored server-side in the `Session` table; the browser only holds a random session id in an **httpOnly** cookie.
- Staff accounts are created by their owner (Team page: email + password). The admin exists only through seed data.
- Secrets (`SESSION_SECRET`, `ANTHROPIC_API_KEY`) live in `backend/.env`, which is in `.gitignore`.

## Access (who may call what)

Every `/api` endpoint is **closed by default** (one middleware in `backend/src/app.js`): signed out → **401**. The only exceptions are sign up / in / out, "who am I", and `/api/public/*` (the client steps above).

| Endpoints | Signed out | Client (no account) | Staff | Owner | Admin |
|---|---|---|---|---|---|
| `/api/public/*` (steps 1–7, manage link) | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/api/staff/*` (own calendar, own time off) | 401 | 401 | ✅ own data only | ✅ own data only | 403 |
| `/api/owner/*` (whole salon, settings, clients) | 401 | 401 | 403 | ✅ own salon only | 403 |
| `/api/admin/*` (all salons, pause/unpause) | 401 | 401 | 403 | 403 | ✅ |

"Own data only" is checked **in the database query** (`where: { salonId: req.salon.id }` or `{ staffId: req.user.id }`), not only by hiding buttons. Asking for someone else's booking id answers **404**, as if it doesn't exist.

The front end also hides pages: signed-out visitors who open `/dashboard`, `/staff` or `/admin` are sent to `/login`, and a wrong role sees "No access".

## Status codes and messages

| Code | When | Example message |
|---|---|---|
| 200 / 201 | OK / created | |
| 400 | A field is wrong or a rule is broken | "Phone number must have 8 to 15 digits…", "You already have 3 upcoming bookings here…" |
| 401 | Not signed in / wrong password | "Please sign in.", "Wrong email or password." |
| 403 | Wrong role, or a rule forbids it | "Your account doesn't have access to this.", "Changes are only possible online until 24 hours before…" |
| 404 | Doesn't exist **or isn't yours** | "Booking not found." |
| 409 | Slot just taken / email already used | "Sorry, that time was just taken. Please choose another one." |
| 429 | Too many attempts | "Too many booking attempts. Please call the salon." |

## How to try it (after the 3 start commands)

1. Open http://localhost:5173/studio-ora-demo, book "Gel nails" with **Blerta (staff)** on any open day.
2. Sign in at http://localhost:5173/login as **staff@ora.test** → "My day" shows the booking → **Done**.
3. Sign in as **owner@ora.test** → "Bookings" shows it for the whole salon.
4. Sign in as **admin@ora.test** → all salons; set "Studio Ora Demo" to *Paused* and step 1 shows "call us".

All test logins use the password in [`README.md`](../README.md) (seed data, test-only).

## Automated tests

`npm test` (in `backend/tests/`, each run on its own temporary database):

1. **Most important rule** (`booking-rule.test.js`): the same person and time can't be booked twice. The second online booking and a staff walk-in both get **409**, and the database has exactly one booking.
2. **Signed out is refused** (`access.test.js`): owner, staff and admin endpoints answer **401**. Extras: the wrong role gets **403**, and another salon's booking id gets **404** and stays unchanged.

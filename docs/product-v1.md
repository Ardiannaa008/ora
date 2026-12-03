# Ora: What's built (v1 in progress)

This page describes what works in the app today and where it differs from the Weekend 1 plan in [`rules-and-flows.md`](rules-and-flows.md). The Weekend 1 docs stay as they were.

## For salon owners

1. **Register** on the Ora site: salon name, your name, email, phone, city, password. A 14-day trial starts (Flow 1, step 9).
2. **Dashboard:**
   - **Bookings:** day-by-day calendar; mark done / no-show / cancel; add walk-in or phone bookings.
   - **Services & prices:** name, price, duration, description.
   - **Team:** who does which service, working hours, time off and breaks. The owner can also take clients.
   - **Opening hours.**
   - **Your page & design:** link (`/your-salon`), description, address, Instagram, two colours, logo, cover photo, **Publish**.
   - **Booking rules:** cancel window (2–48 h), buffer (0–30 min), min/max booking time, max upcoming bookings, no-show limit.
   - **Chat box & FAQ:** turn the chat on/off, write questions and answers, try the chat.
   - **Clients:** list, unblock after no-shows, download as CSV.

## For clients (in Albanian, Macedonian or English)

- The salon's page in its colours: services and prices, opening hours, FAQ.
- **Book in 4 steps:** service → person or "anyone available" → day and free time → name + phone. No account.
- A **manage link** to cancel or change the time, free until the salon's cancel window (default 24 h); after that, "call the salon".
- An **"Ask the salon" chat box**, which answers from the salon's own information.

## Business rules that are enforced

| Rule | Where |
|---|---|
| 1. Free cancel/reschedule until the window | `public.js` → `assertCanChange` |
| 2. Never double-booked | `booking.js` → final check inside a transaction |
| 3. Max days / min hours ahead | `booking.js` → `freeSlots` |
| 4. Duration + buffer | `booking.js` → `endsAt` |
| 5. Blocked after N no-shows, owner can unblock | `owner.js` → `PATCH /bookings/:id`, `PATCH /clients/:id` |
| 6. Max upcoming bookings per client | `booking.js` → `createBooking` |
| 7. Only the owner changes prices/services/staff | `auth.js` → `requireOwner` |
| 8. Phone required; one phone = one client per salon | `http.js` → `phone()`, unique `(salonId, phone)` |
| 10. Prices shown = prices paid, payment in salon | shown on the page and in the confirmation |
| 11. Paused salons can't take online bookings | `booking.js` → `onlineBookingOpen` (status set by admin later) |
| 12. Salon owns its client list, export any time | `GET /clients/export.csv` |
| 13. Phones only for booking messages; separate marketing box | unticked checkbox, `marketingConsent` |

## Differences from the Weekend 1 plan (decided by Ardiana)

- **Owners register themselves.** Flow 1 said the platform admin creates the salon. Ardiana chose self-registration so salons can set everything up alone. In-person setup is still possible: Ardiana can sit with the owner while they register.
- **AI cost protection.** A monthly AI budget for all salons (default $20, Ora stops before going over), and limits per client (10/hour, 30/day) and per salon (100/day). Over a limit, clients get free answers instead of AI.
- **Chat box added.** `business.md` said "v1 needs no AI features". The chat box works **free** by default (keyword answers from the salon's data). Real AI (Claude) is optional and only on when Ora's API key is set, because it costs money per message.

## Not built yet

- WhatsApp/email reminders (rule 9) and confirmation messages. The client sees the manage link on screen for now.
- Staff logins (staff exist, but only the owner logs in).
- Platform admin panel (suspend unpaid salons, usage statistics) and subscription payments.
- Automatic deletion 30 days after a salon leaves (rule 12).

# ONE DAY Barbería Operations

This document is the production-readiness checklist for the booking, payment,
cancellation, and admin operations layer.

## Required Environment Variables

- `DATABASE_URL`: Neon PostgreSQL connection string.
- `MERCADO_PAGO_ACCESS_TOKEN`: server-only Mercado Pago access token.
- `NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY`: Mercado Pago public key, if client SDK is added later.
- `NEXT_PUBLIC_SITE_URL`: public HTTPS site URL used in payment and cancellation links.
- `MERCADO_PAGO_WEBHOOK_SECRET`: Mercado Pago webhook signature secret.
- `JWT_SECRET`: session signing secret for auth/admin protection.
- `CRON_SECRET`: server-only bearer secret for internal scheduled maintenance.
- `UPSTASH_REDIS_REST_URL`: optional Redis REST URL for production rate limiting.
- `UPSTASH_REDIS_REST_TOKEN`: optional Redis REST token for production rate limiting.
- `SEED_ADMIN_EMAIL`: first admin email for `npm run db:seed`.
- `SEED_ADMIN_PASSWORD`: first admin password. Use a strong value and do not commit it.
- `SEED_ADMIN_NAME`: first admin display name.

Legacy aliases are still supported by existing code:

- `MP_ACCESS_TOKEN`
- `MP_WEBHOOK_SECRET`
- `APP_BASE_URL`

Do not expose `MERCADO_PAGO_ACCESS_TOKEN`, `MP_ACCESS_TOKEN`, `JWT_SECRET`, or webhook secrets to the client.

If Upstash variables are not set, the app uses an in-memory rate limiter. That
is acceptable for local development and a single-process preview, but production
should use Redis/Upstash so limits work across deployments and server instances.

## Local Commands

```bash
npm install
npx prisma migrate dev
npm run db:seed
npm run dev
npm test
npm run build
```

## Production Commands

```bash
npx prisma migrate deploy
npm run build
```

Run `npm run db:seed` in production only when you intentionally want to seed or refresh initial barber/service records. Review the seed script first.

## Production Security Checklist

Before launch:

1. Set `NEXT_PUBLIC_SITE_URL` to the real HTTPS domain. Do not use localhost.
2. Set a long random `JWT_SECRET`.
3. Set Mercado Pago production credentials and webhook secret.
4. Set a long random `CRON_SECRET` for scheduled maintenance.
5. Configure Upstash Redis for production rate limiting.
6. Run `npx prisma migrate deploy` against Neon after taking a backup.
7. Run `npm test` and `npm run build`.
8. Confirm anonymous users cannot see admin navigation.
9. Confirm normal `USER` accounts cannot access `/admin` or admin APIs.
10. Confirm the seeded `SUPER_ADMIN` can access `/admin`.
11. Rotate credentials when staff leaves.

Security headers are configured globally in `next.config.ts`:

- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- conservative `Permissions-Policy`
- a CSP that allows the app and Mercado Pago checkout connections

TODO before a high-traffic launch: review CSP in report-only mode with the final
production domain, analytics tools, fonts, and any third-party widgets.

## Rate Limiting And Abuse Prevention

Sensitive public endpoints are rate limited:

- Login: 5 attempts per 10 minutes per IP/email.
- Registration: 3 attempts per hour per IP.
- Booking: 5 attempts per 15 minutes per IP/phone/email.
- Customer cancellation: 10 attempts per 15 minutes per IP.
- Customer cancellation-link generation: 10 attempts per 15 minutes per IP.
- High-risk admin mutations: 60 attempts per 10 minutes per admin/scope.

When a limit is hit, the API returns `429` with:

```json
{ "ok": false, "error": "RATE_LIMITED", "message": "Demasiados intentos. Intenta de nuevo mas tarde." }
```

If a legitimate customer hits a limit:

1. Ask them to wait for the `Retry-After` window.
2. Verify they are not repeatedly double-clicking the booking button.
3. For urgent cases, create the appointment manually from admin.
4. If false positives are frequent, adjust limits or move from in-memory to Upstash.

The booking form also includes a hidden honeypot field. If it is filled, the
server rejects the request before creating appointments or payment preferences.
Do not replace this with CAPTCHA unless spam becomes a real operational issue.

## Input And Error Handling

Public APIs trim and validate input before business logic:

- registration and login normalize email
- booking normalizes phone/email
- booking rejects past appointment times
- booking rejects duplicate active submissions for the same customer/service/barber/time
- notes and names have length limits
- server-side logic ignores client-submitted `userId`, `price`, `status`, `paymentStatus`, or role-like fields
- availability and price are rechecked on the server

Public responses avoid stack traces, raw Prisma errors, password hashes, reset
tokens, webhook payloads, and Mercado Pago secrets.

## Mercado Pago Production Checklist

1. Use production `MERCADO_PAGO_ACCESS_TOKEN`.
2. Keep the access token server-only.
3. Set `NEXT_PUBLIC_SITE_URL` to HTTPS before creating preferences.
4. Configure the webhook URL: `/api/webhooks/mercadopago`.
5. Set and verify `MERCADO_PAGO_WEBHOOK_SECRET`.
6. Test success, pending, and failure checkout flows.
7. Confirm legacy pack/payment webhook behavior still works.
8. Never mark Mercado Pago payments as paid unless webhook/API verification confirms it.

## Backup And Migration Reminder

Before every production migration:

1. Back up Neon.
2. Review the generated Prisma migration.
3. Run `npx prisma migrate deploy`.
4. Smoke test login, booking, Mercado Pago, admin appointments, penalties, and analytics export.
5. Keep rollback notes for any manual data migration.

## Windows Prisma File-Lock Troubleshooting

On Windows, a running Next.js dev server can keep Prisma query engine files open
and make `npm run build` fail even when the code is correct.

Use this recovery sequence:

```powershell
Get-Process node -ErrorAction SilentlyContinue | Stop-Process
Remove-Item -Recurse -Force .next
npm.cmd run build
```

Then restart development with `npm.cmd run dev`.

## First Admin User

Admin access is role-based. Public customers can book without creating an account, and public registration creates normal `USER` accounts only.

To create or refresh the first admin account:

1. Set `SEED_ADMIN_EMAIL`.
2. Set `SEED_ADMIN_PASSWORD` with at least 12 characters.
3. Optionally set `SEED_ADMIN_NAME`.
4. Run `npm run db:seed`.

The seed creates or updates that account as `SUPER_ADMIN` and active. Do not print, commit, or share the raw password. Rotate credentials when staff leaves.

## Roles

| Role | Can do |
|---|---|
| `USER` | Can browse public site, book appointments, cancel via secure link, log in to manage their bookings/classes. Cannot reach `/admin`. |
| `ADMIN` | Everything `USER` can do, **plus** open `/admin` and operate appointments, agenda, calendario, citas, clientes, horarios, servicios, barberos, auditoria. **Cannot** create or modify users, change roles, or reset passwords. |
| `SUPER_ADMIN` | Everything `ADMIN` can do, **plus** create staff/admin users, change roles, activate/deactivate users, and reset passwords from `/admin/usuarios`. |

The system always requires **at least one active `SUPER_ADMIN`**. Any operation that would leave the system without one is rejected and audited as `LAST_SUPER_ADMIN_ACTION_BLOCKED`.

## Customer Accounts

Customers can still book as guests. A customer account is optional and is meant
to make daily booking easier:

1. Open `/register`.
2. Enter name, phone, email, password, and accept terms/privacy.
3. Public registration always creates an active `USER` account.
4. The registration endpoint ignores any submitted `role` value. Public users
   cannot create `ADMIN` or `SUPER_ADMIN` accounts.
5. The app creates or links a `Customer` profile using normalized phone/email.

After login, normal users land on `/cuenta`. They can open `/mis-citas` to see
their upcoming and past barbershop appointments. Guest appointments continue to
work, but only appointments linked to the logged-in user's `Customer` profile
show up in `/mis-citas`.

When a logged-in user books from `/reservar`, the booking form pre-fills name,
phone, and account email. The server reads the session cookie and links the
appointment to the user's `Customer` profile. The client never sends or controls
the user role.

### Test customer account flow

1. Open `/register` and create a normal customer account.
2. Confirm the navbar shows `Mis citas`, `Mi cuenta`, and `Cerrar sesion`.
3. Open `/reservar`; customer fields should be pre-filled.
4. Create a cash appointment.
5. Open `/mis-citas`; the appointment should appear.
6. Click `Cancelar cita`; the app generates a secure cancellation link and opens
   the `/cancelar/[token]` confirmation flow.
7. Log out and verify anonymous users see `Iniciar sesion`, not admin links.
8. Log in with a normal `USER` and open `/admin`; access should be rejected.

## User Management (Phase 7)

User CRUD lives in `/admin/usuarios`. Only `SUPER_ADMIN` sees the create / edit / activate / reset-password actions; `ADMIN` users see the read-only list.

### Create a staff or admin user

1. Sign in as a `SUPER_ADMIN`.
2. Open `/admin/usuarios` and click **Crear usuario**.
3. Enter:
   - Full name (≥ 2 chars).
   - Email (becomes the login identity, must be unique).
   - Role: `USER`, `ADMIN`, or `SUPER_ADMIN`.
   - Estado inicial: active or inactive.
   - Temporary password (≥ 10 chars, must include letters and numbers, no whitespace, not a common password).
4. Save. Share the temporary password through a **secure out-of-band channel** (signed message, password manager link, in-person). The app never emails or stores the raw password.
5. The user signs in with that password and should change it from their account page.

> **Note**: public registration (`POST /api/register`) cannot create `ADMIN` or `SUPER_ADMIN`. New roles are only created by an existing `SUPER_ADMIN` from the panel or via the seed env vars.

### Edit a user

`SUPER_ADMIN` can update **name**, **role**, and **active state** from the *Editar* dialog. Email changes are intentionally disabled in this phase because the email is the login identity (TODO Phase 8: rotate email with a verification flow).

Self-protection: if a `SUPER_ADMIN` tries to demote or deactivate themselves while being the only active `SUPER_ADMIN`, the request is rejected with `409 LAST_SUPER_ADMIN_DEMOTION` / `LAST_SUPER_ADMIN_DEACTIVATION` and an entry is added to the audit log.

### Deactivate a staff member when they leave

1. Open `/admin/usuarios` as `SUPER_ADMIN`.
2. Find the row, click **Desactivar**, and confirm.
3. The user can no longer log in (`/api/auth/login` returns the generic `INVALID_CREDENTIALS` error to avoid leaking account state).
4. Existing JWT cookies remain valid until they expire (max 7 days) but every server-side admin check (`/admin` layout, `requireAdmin`, `/api/auth/me`) re-reads `User.isActive` from the DB and rejects the next request. Plan to rotate the JWT secret if a session must be revoked instantly.

### Reset a staff password

1. Open `/admin/usuarios` as `SUPER_ADMIN`, click **Reset password** in the row.
2. Enter a temporary password that meets the policy.
3. The new password is hashed with bcrypt and stored. The audit log records `USER_PASSWORD_RESET`; the password itself is **never** logged or persisted in plain text.
4. Share the temporary password through a secure channel and ask the user to change it.

> TODO Phase 8: add a `forcePasswordChange` flag and an admin-initiated reset-by-token email flow.

### Audit logs for user management

`/admin/auditoria` shows the new actions:

- `USER_CREATED`
- `USER_UPDATED`
- `USER_ROLE_CHANGED`
- `USER_ACTIVATED`
- `USER_DEACTIVATED`
- `USER_PASSWORD_RESET`
- `SUPER_ADMIN_CREATED`
- `LAST_SUPER_ADMIN_ACTION_BLOCKED`

Metadata never contains raw passwords, password hashes, or reset tokens.

### Security reminders

- Use unique, strong passwords; do not share admin accounts.
- Rotate the password and deactivate the account when staff changes.
- Never expose `/admin/usuarios` actions to public users.
- Never remove the last active `SUPER_ADMIN`.
- The public navbar hides admin entries from anonymous visitors and normal users by design — do not add a public link.

## Admin Login And Protection

- `/admin` and nested admin routes require a valid session.
- The user must be active and have role `ADMIN` or `SUPER_ADMIN`.
- Normal `USER` accounts are redirected away from admin pages.
- Admin API routes also check role server-side.
- The public navbar intentionally does not show an admin link to anonymous visitors or normal users.
- Admin users see `Panel admin` only after the server has verified the session role.

To verify:

1. Open `/admin` without a session; it should redirect to `/login?next=/admin`.
2. Login as a normal user and open `/admin`; it should show the unauthorized flow.
3. Login as the seeded admin and open `/admin`; the panel should load.

## Test Cash Booking

1. Open `/reservar`.
2. Select service, barber, date, and time.
3. Enter customer details.
4. Choose `Pagar en barbería`.
5. Accept the cancellation/no-show policy.
6. Confirm the appointment.
7. Confirm the success state includes a cancellation link.
8. Verify the appointment appears in `/admin/citas`.

## Test Mercado Pago Booking

1. Set `MERCADO_PAGO_ACCESS_TOKEN`, `NEXT_PUBLIC_SITE_URL`, and webhook secret variables.
2. Make sure `NEXT_PUBLIC_SITE_URL` is a public HTTPS URL, not localhost.
3. Open `/reservar`.
4. Choose `Pagar ahora con Mercado Pago`.
5. Complete the Mercado Pago checkout.
6. Verify the result page.
7. Verify the webhook updates `AppointmentPayment.status` and the appointment status.

## Test Webhook

1. Configure the webhook URL in Mercado Pago:
   `/api/webhooks/mercadopago`
2. Confirm webhook signatures are enabled and match `MERCADO_PAGO_WEBHOOK_SECRET`.
3. Use a test payment event.
4. Check `WebhookLog` and `AppointmentPayment`.
5. Confirm legacy pack/payment webhook behavior still works.

## Test No-Show Penalties

1. Open `/admin/citas`.
2. Mark an eligible appointment as `NO_SHOW`.
3. Confirm a pending `CustomerPenalty` of `10000` cents is created.
4. Open `/admin/clientes`.
5. Send the manual WhatsApp penalty message if needed.
6. Try booking again with the same phone or email while the penalty is pending; booking should be blocked before an appointment or payment preference is created.
7. Mark the penalty as paid or waive it with a short note.
8. Try booking again with the same phone/email; the booking lock should be lifted.

Do not auto-charge the $100 MXN fee. Manual resolution is acceptable until a reviewed legal/payment flow exists.

## Test Cancellation Links

1. Create a cash booking from `/reservar`.
2. Open the cancellation link shown in the success state.
3. Confirm the appointment summary is shown.
4. Cancel with an optional reason.
5. Verify the appointment is `CANCELLED`, `cancelledBy` is `CUSTOMER`, and the slot becomes available again.
6. Test a late cancellation by using an appointment inside the deadline; the page should ask the customer to contact the barbershop.

## Daily Admin Routine

Use `/admin/agenda` as the main day-to-day screen.

1. Open `/admin/agenda`.
2. Confirm the date is correct.
3. Filter by barber if the shop is assigning chairs individually.
4. Review the timeline from top to bottom.
5. Use the WhatsApp buttons to send confirmation, reminders, payment follow-up, cancellation links, no-show notices, or rebooking invitations.
6. Review every WhatsApp message before sending. The system only opens a prefilled `wa.me` link; it never sends automatically.
7. Change appointment status only after the real-world action happened.

Use `/admin/calendario` when you need a broader weekly view.

1. Pick the week.
2. Filter by barber if needed.
3. Click a day to jump back into the detailed agenda.
4. Do not drag appointments in this phase. Rescheduling should be handled as a reviewed admin action in a later phase.

## Manual WhatsApp Process

All WhatsApp communication is manual in Phase 5.

- `Confirmacion`: sends appointment details and a secure cancellation link.
- `Recordatorio`: reminds the customer of date and time.
- `Link cancelacion`: generates a fresh secure cancellation link and opens WhatsApp.
- `Pago pendiente`: asks the customer to complete or clarify payment.
- `Pago confirmado`: lets the customer know the payment was received.
- `Cancelacion`: confirms the appointment was cancelled.
- `No-show`: explains the no-show situation professionally.
- `Penalizacion`: asks the customer to resolve a pending fee or booking lock.
- `Reagendar`: invites the customer to book again.
- `Contacto`: opens a general follow-up message.

Important:

- The admin must review and send the message manually.
- Do not add WhatsApp Business API, Twilio, SMS, or automatic email without a separate business decision.
- Do not hardcode localhost in customer-facing links. Use `NEXT_PUBLIC_SITE_URL`.

## Walk-In Clients

When a customer arrives without a booking:

1. Open `/admin/agenda` or `/admin/horarios`.
2. Use `Cliente presencial`.
3. Choose barber, start time, and duration.
4. Keep the default reason `Cliente presencial` or adjust it.
5. Create the blocked slot.
6. Confirm the block appears in the agenda timeline.

This prevents online customers from booking the same chair/time while the walk-in is being served.

## Appointment Status Operations

- Confirm only when the barbershop accepts the appointment.
- Complete only after the service is finished.
- Cancel only when the appointment should release the slot.
- Mark no-show only when the customer did not arrive and did not cancel.
- Marking no-show creates or refreshes the pending $100 MXN penalty/lock.
- Completed, cancelled, and no-show appointments should not be moved back to pending.

## Penalty Resolution

Use `/admin/clientes`.

1. Filter `Pendientes`.
2. Send a manual WhatsApp penalty message if useful.
3. Mark as paid when the customer resolves the fee.
4. Waive only when the business decides not to enforce the lock.
5. After resolution, the customer can book again with the same phone/email.

## Audit Review

Use `/admin/auditoria` to review operational events:

- appointment status changes
- no-show penalty creation
- penalty paid/waived actions
- blocked slot creation/deletion
- service or barber updates
- generated cancellation links

Metadata is intentionally summarized in the UI. Do not expose raw payment/webhook payloads to operators unless needed for debugging.

## Analytics Dashboard

Use `/admin/analytics` to review how the barbershop is performing.

Available filters:

- Date range: hoy, esta semana, este mes, mes pasado, or custom range.
- Barber.
- Service.
- Payment method: efectivo or Mercado Pago.
- Appointment status.

Revenue rules:

- `Ingresos estimados` includes completed appointments and projected confirmed appointments.
- Cash appointments are estimates until they are marked completed.
- Mercado Pago only counts as paid revenue after the webhook marks the payment as paid.
- `Ingresos pagados` means Mercado Pago paid appointments plus completed cash appointments.
- Analytics are operational reporting, not accounting-grade books.

Useful sections:

- `Servicios mas solicitados`: see appointment count, estimated revenue, and average price by service.
- `Rendimiento por barbero`: appointments, completed, cancelled, no-shows, and estimated revenue per barber.
- `Metodos de pago`: cash vs Mercado Pago, paid, and pending payment counts.
- `No-shows y sanciones`: pending/paid/waived penalties and pending amount.
- `Clientes frecuentes`: repeat customers, last appointment, and no-show count.

CSV export:

1. Open `/admin/analytics`.
2. Choose filters.
3. Click `Exportar CSV`.
4. The export includes appointment date, customer, phone, barber, service, appointment status, payment method/status, price, and no-show penalty status.

The CSV intentionally does **not** include password hashes, cancellation tokens, webhook payloads, audit secrets, or payment secrets.

## Scheduling Integrity (Phase 8)

Concurrent customers picking the same barber/time slot are protected by **three layers**, in this order:

1. **Application read at booking time** — Public availability (`/api/availability`) and the booking UI use the same overlap rules as the server, but the UI snapshot can become stale between fetch and submit.
2. **Serializable transaction in `createAppointment`** — every successful `POST /api/appointments` opens a Prisma transaction with `Prisma.TransactionIsolationLevel.Serializable`. Inside the transaction the server re-runs all checks against the same snapshot:
   - barber and service still active,
   - appointment is not in the past,
   - inside business hours and on a generated candidate slot,
   - customer not locked by a pending penalty,
   - no duplicate active appointment for the same customer/barber/service/date/start,
   - **`assertSlotIsAvailable` re-queries `Appointment` (status PENDING/PENDING_PAYMENT/CONFIRMED) and `BlockedSlot` for any range overlap**.
   The serializable level guarantees that the check and the insert see the same view of the DB; if a competing transaction has already inserted a conflicting row, Postgres serializes them and the loser sees `SLOT_UNAVAILABLE`.
3. **Indexes** — the schema declares `(barberId, appointmentDate, startTime)` on Appointment and `(barberId, blockDate, startTime)` on BlockedSlot. Phase 8 ships an opt-in SQL script (`scripts/sql/phase-8-scheduling-integrity.sql`) that adds extra composite indexes covering `endTime` + `status` and a partial index for the PENDING_PAYMENT sweep. The application does **not** depend on these for correctness; they are pure performance.

The single source of truth for these rules lives in [`src/lib/scheduling.ts`](../src/lib/scheduling.ts):
`doTimeRangesOverlap`, `getAppointmentDateTimeRange`, `findOverlappingActiveAppointment`, `findOverlappingBlockedSlot`, `assertSlotIsAvailable`, plus the `BLOCKING_APPOINTMENT_STATUSES` constant.

### Why availability is checked again at booking time

A customer browsing slots on their phone can leave the page open for minutes. By the time they submit, another customer may have grabbed the slot. Trusting only the previous availability fetch would cause double-booking, so the server re-evaluates the slot inside the same transaction that creates the appointment row. Same logic applies to admin walk-in blocks: `createBlockedSlot` runs inside its own serializable transaction.

### What happens if two customers pick the same slot

- The first transaction to commit wins and gets the appointment.
- The second transaction either:
  - sees the new row and rejects with `SLOT_UNAVAILABLE`, or
  - is serialized by Postgres and is forced to retry against the new snapshot, in which case the application layer turns the conflict into `SLOT_UNAVAILABLE`.
- The booking UI catches the `SLOT_UNAVAILABLE` / `DUPLICATE_APPOINTMENT` / `BLOCKED_SLOT_CONFLICT` codes, shows the safe Spanish message, sends the customer back to the date/time step, and refreshes the slot list automatically.
- Customer-facing copy:
  > Ese horario acaba de ser reservado o ya no está disponible. Por favor elige otro horario.

### How PENDING_PAYMENT expiration works

A Mercado Pago booking is created as `status=PENDING_PAYMENT, paymentStatus=PENDING` to hold the slot while the customer completes checkout. The hold is bounded:

- `expireOldPendingPaymentAppointments` runs **opportunistically** before every availability fetch and at the start of `assertSlotIsAvailable` inside `createAppointment` / `createBlockedSlot`. It cancels any appointment older than `PAYMENT_HOLD_MINUTES` (30 minutes) that is still PENDING_PAYMENT/PENDING and emits an `APPOINTMENT_CANCELLED_BY_ADMIN` audit log with `metadata.reason = "PENDING_PAYMENT_EXPIRED"` per affected appointment.
- The scheduled maintenance endpoint `/api/cron/expire-pending-payments` runs the same function automatically when called by a trusted cron job.
- The matching `AppointmentPayment` rows flip from `PENDING` to `EXPIRED`.
- The expiration **only** touches rows that are still `paymentStatus = PENDING`. Already-paid rows are never altered by this sweep.

## Scheduled Maintenance / Cron

Purpose: release expired Mercado Pago holds even when no customer is browsing
availability. Opportunistic cleanup still exists as a backup, but cron keeps the
agenda cleaner during quiet periods.

Endpoint:

- `POST /api/cron/expire-pending-payments`
- `GET /api/cron/expire-pending-payments` is also supported for schedulers that only call GET.

Both methods require:

```http
Authorization: Bearer <CRON_SECRET>
```

Recommended schedule: every 5 minutes.

Required env:

- `CRON_SECRET`: long random server-only value.

Example curl:

```bash
curl -X POST "$NEXT_PUBLIC_SITE_URL/api/cron/expire-pending-payments" \
  -H "Authorization: Bearer $CRON_SECRET"
```

Expected success response:

```json
{ "ok": true, "expiredCount": 0, "durationMs": 12 }
```

Audit logs:

- Each appointment expired by the sweep still gets `APPOINTMENT_CANCELLED_BY_ADMIN` with `metadata.reason = "PENDING_PAYMENT_EXPIRED"`.
- Each cron run adds `CRON_PENDING_PAYMENT_EXPIRATION_RUN` with `expiredCount`, `durationMs`, `holdMinutes`, and `triggeredBy = "cron"`.
- Manual admin runs from `/api/admin/maintenance/expire-pending-payments` add `ADMIN_PENDING_PAYMENT_EXPIRATION_RUN`.

How to configure on Vercel:

1. Add `CRON_SECRET` to project environment variables.
2. Configure a scheduled request every 5 minutes to `/api/cron/expire-pending-payments`.
3. Ensure the request includes `Authorization: Bearer <CRON_SECRET>`.
4. Deploy and test with the curl command above.
5. Check `/admin/auditoria` for `CRON_PENDING_PAYMENT_EXPIRATION_RUN`.

How to verify expired holds release slots:

1. Create a Mercado Pago appointment and leave it unpaid.
2. Wait more than 30 minutes.
3. Run the cron endpoint manually with the bearer secret.
4. Confirm the response `expiredCount` increased.
5. Confirm the appointment is `CANCELLED`, payment status is `EXPIRED`, and the slot appears available again.

Troubleshooting:

- `401` means the bearer header is missing, invalid, or `CRON_SECRET` is not configured.
- `500` means a server error occurred; check deployment logs.
- `expiredCount: 0` means no pending Mercado Pago hold was older than 30 minutes.
- Late Mercado Pago webhooks are still handled by the existing webhook sync logic and will not double-book a slot.

### What happens if the Mercado Pago webhook arrives late

If the webhook reports `PAID` after the local sweep already cancelled the booking, `syncAppointmentPaymentFromMercadoPago` re-checks slot availability **excluding** the old appointment id:

- If the slot is still free → the appointment is restored to `CONFIRMED, PAID` (no double-booking risk).
- If another active appointment now occupies the slot → the appointment is **left CANCELLED**, the payment row is still updated with the provider data, and an audit event with `metadata.reason = "LATE_PAYMENT_REQUIRES_REVIEW"` (and the `conflictingAppointmentId`) is logged. Operations should refund or compensate the customer manually.

This is intentional: we never silently double-book.

### Admin blocked slots

`POST /api/admin/blocked-slots` runs the same overlap re-check inside a serializable transaction:

- Overlap with an active appointment → `409 BLOCKED_SLOT_CONFLICT`. The admin UI surfaces:
  > No se puede bloquear este horario porque ya existe una cita activa.
- Overlap with another blocked slot → `409 SLOT_UNAVAILABLE`.
- Outside business hours / weekend → `OUTSIDE_BUSINESS_HOURS`.

### Troubleshooting "slot unavailable" errors

1. Confirm the customer is actually trying to book a future weekday slot inside business hours.
2. Open `/admin/agenda` for that day and barber to inspect existing appointments and blocked slots.
3. Check `/admin/auditoria` for recent `APPOINTMENT_CANCELLED_BY_ADMIN` rows with `reason = "PENDING_PAYMENT_EXPIRED"` to see whether a stale Mercado Pago hold just expired.
4. If the same customer hits `DUPLICATE_APPOINTMENT`, look for an existing PENDING/CONFIRMED appointment in `/admin/citas` filtered by their phone — the server is preventing them from creating a second copy of the same booking.
5. If you see `LATE_PAYMENT_REQUIRES_REVIEW` audit entries, the Mercado Pago webhook arrived after expiration **and** another customer claimed the slot. Refund or reschedule the original customer manually.

### Future TODO (Phase 9 candidates)

- Postgres `EXCLUDE USING gist` constraint on `Appointment` (requires the `btree_gist` extension and a Prisma-friendly raw migration). The SQL is documented at the bottom of `scripts/sql/phase-8-scheduling-integrity.sql`.
- Add a dedicated `LATE_PAYMENT_REQUIRES_REVIEW` audit action (currently piggy-backs on `APPOINTMENT_STATUS_UPDATED` with a `reason` field).

## What Not To Do In Production

- Do not use localhost as `NEXT_PUBLIC_SITE_URL`.
- Do not expose Mercado Pago access tokens or webhook secrets in browser code.
- Do not force dependency upgrades without review.
- Do not run destructive migrations without a database backup.
- Do not manually edit payment status unless the business process is explicit and audited.
- Do not let public users self-register as admin.
- Do not expose admin links as a marketing feature.
- Do not enforce penalties publicly without reviewing the customer-facing legal copy.

## Phase 6 Candidates

- WhatsApp Business API, SMS, or email reminders.
- Customer accounts or phone-based booking history.
- Advanced analytics and revenue dashboards.
- Stronger PostgreSQL exclusion constraints for schedule overlaps.
- Refund automation for Mercado Pago, if desired and legally reviewed.
- Ecommerce/product-line expansion.

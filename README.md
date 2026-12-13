# ONE DAY Barbería

A Next.js application for cash-only barbershop reservations. Guests book with their name and phone and receive a private link to cancel or reschedule before the cutoff and download an ICS calendar entry. The staff panel manages appointments, barber schedules, service ordering, catalog photos, business closures, and cash receipts.

## Run locally

Use Node.js 22 and a development PostgreSQL database. Run the npm commands from this directory, which contains `package.json`. Use the existing `.env` or copy `.env.example` on a fresh checkout. Set `DATABASE_URL`, `JWT_SECRET`, and `NEXT_PUBLIC_SITE_URL` in `.env`. Use the five R2 settings when testing profile photos.

```sh
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Set `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and optionally `SEED_ADMIN_NAME` in `.env` before running `npm run db:seed`. The command creates an administrator when the address is unused or verifies the configured credentials when the account already exists. Sign in at `http://localhost:3000/admin`. See the [operations guide](docs/OPERATIONS.md) for explicit password recovery, demo mode, and Vercel setup.

## Verify

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

To run the PostgreSQL integration suite and browser suite, set `BOOKING_TEST_DATABASE_URL` to an isolated local database ending in `_qa`. Use that same URL as `DATABASE_URL` to apply migrations first. Install Chromium with `npx playwright install chromium`, then run `npm test` and `npm run test:browser`. Set `BOOKING_TEST_REAL_R2=1` to verify image management with dedicated R2 objects. To use an installed Microsoft Edge, set `PLAYWRIGHT_CHROMIUM_CHANNEL=msedge`. After a successful build, set `PLAYWRIGHT_SERVER_MODE=production` to exercise the production server.

See [Operations](docs/OPERATIONS.md) for Neon, Cloudflare R2, Vercel, and migration procedures.

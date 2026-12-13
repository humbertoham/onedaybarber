# Operations

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection URI with TLS. A pooled URL is suitable for the Vercel runtime. |
| `DATABASE_URL_UNPOOLED` | Optional direct connection to the same database for migration commands. |
| `JWT_SECRET` | Stable server-only secret of at least 32 random bytes. Used to sign staff sessions and generate retryable private booking links. Existing persisted links remain usable by token hash after rotation. |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for site metadata. |
| `R2_ACCOUNT_ID`, `R2_BUCKET_NAME` | Cloudflare account and dedicated catalog image bucket. |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Server-only access keys with Object Read & Write access scoped to the profile bucket. |
| `R2_PUBLIC_URL` | HTTPS public delivery origin or custom domain for the same bucket. |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` | Server-only values used by the administrator initialization and explicit password recovery commands. |

Local project commands read `.env` in the directory containing `package.json`. The launcher gives its settings precedence over inherited application variables and reports alternate Next.js environment files by name. Move any needed settings into `.env` before setting those files aside. Vercel deployments use the project environment supplied by Vercel. Keep database, authentication and R2 secrets out of `NEXT_PUBLIC_*` variables. [Next.js environment precedence](https://nextjs.org/docs/app/guides/environment-variables#environment-variable-load-order)

Run `npm run db:seed` to create the configured administrator or confirm that the credentials match an active administrator. Changing `SEED_ADMIN_PASSWORD` in `.env` takes effect in PostgreSQL only after an explicit recovery. Run `npm run db:admin:sync` to check the mismatch and `npm run db:admin:sync -- --apply` to update the existing hash. Password recovery invalidates that account’s older sessions. Roles and account status are managed separately.

Configure separate development, preview, and production values. Public asset access is for optimized barber and service photos. The configured Cloudflare development URL works for verification. Set a production R2 custom domain before launch for production image delivery. Cloudflare custom domains support caching. [Cloudflare public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/)

## Neon and migration

1. Confirm that the existing Neon branch has the repository's migration history. Rehearse on a copy or recovery branch and check the new availability rules with sample reservations.
2. Use a migration role that can alter the relevant tables, create indexes and functions, and install `btree_gist`. Run `npm run db:migrate` with the branch's direct connection URI in `DATABASE_URL_UNPOOLED` when available. This command uses `DATABASE_URL` otherwise. [Neon btree_gist](https://neon.com/blog/btree_gist)
3. Pause booking traffic for the cutover. The migration locks the appointment table during backfill and index creation. The old app cannot write new appointments against the migrated schema. Apply the migration, deploy this revision, verify booking, and then reopen traffic.
4. Check the default opening hours and cancellation cutoff under **Ajustes**. Existing barbers inherit those hours until their own hours are saved.

The configured database contains empty lowercase tables from an earlier Drizzle application. The initial Prisma migration was transactionally applied after checking for name collisions, then recorded with `npx prisma migrate resolve --applied 20250917054114_init`. The remaining Prisma history was applied with `npm run db:migrate`. The existing Drizzle tables and ledger are retained. Subsequent releases use the regular migration command.

The migration preserves reservations, administrators, historical payment data, and legacy appointment lengths. Existing appointments receive a price from their recorded charge or quote when available. For appointments without a historical amount, the migration takes the service price at migration time. Historical paid cash is counted by payment date when one can be recovered from a payment record. Unconfirmed online payment holds stay visible in the reservation list and release availability. Resolve those records explicitly if needed.

PostgreSQL exclusion constraints protect elapsed local appointment ranges on each barber and date. One constraint covers new appointments against one another. A second covers new appointments against overlapping legacy reservations, including historical overlaps already present in the database. In application transactions, a shared settings lock and ordered barber locks serialize booking, rescheduling, blocking, and schedule edits where they interact. PostgreSQL also holds request replay records and rate limit counters. New appointments use `America/Chihuahua` and store UTC instants alongside local dates and hours. Existing appointments retain their recorded instants and scheduling timezone. Business-wide closures use the same settings lock as weekly schedule edits and booking moves. Guest changes keep the barber, service and booked price, and use the cancellation cutoff.

## Cloudflare R2

Configure the bucket and bucket-scoped token in Cloudflare, then add the five R2 variables to the Vercel project. Use a preview bucket to test upload, replacement, and removal. The endpoint accepts at most 3 MiB. The server decodes JPEG, PNG, and WebP and re-encodes the image as a bounded WebP. It writes each key with a create-only precondition, commits the database pointer, and then removes the old object. [Cloudflare conditional operations](https://developers.cloudflare.com/r2/api/s3/conditional-operations/)

If object removal fails or a database commit cannot be confirmed, compare the bucket's `barbers/`, `services/`, `haircuts/`, and `site/` keys with the corresponding `photoKey` records. Delete an unreferenced object only after in-flight uploads have settled and the database is reachable. The app reports cleanup failures without discarding the current database pointer.

## Run the populated demonstration

Create an isolated loopback PostgreSQL database ending in `_demo` and add its demo profile to the same `.env` in the website directory. The demo app uses port 3002, so the regular app can keep port 3000.

```dotenv
DEMO_DATABASE_URL=postgresql://postgres:YOUR_LOCAL_PASSWORD@localhost:5432/one_day_demo
DEMO_JWT_SECRET=YOUR_DEMO_SIGNING_SECRET
DEMO_SEED_ADMIN_EMAIL=admin@example.test
DEMO_SEED_ADMIN_PASSWORD=YOUR_DEMO_ADMIN_PASSWORD
```

Run the commands from the directory that contains `package.json`.

```sh
node scripts/run-with-env.mjs demo prisma migrate deploy
npm run db:seed:demo -- --fresh-hours
node scripts/run-with-env.mjs demo script seed-barbershop.mjs
node scripts/run-with-env.mjs demo next build
npm run demo
```

Use `--fresh-hours` on an unused database with the migration defaults. The regular `npm run db:seed:demo` preserves an existing schedule and publishes missing examples once. The seed records the initialization in the database so repeat runs preserve staff edits and removals. For authorized remote staging, configure that environment’s dedicated `DATABASE_URL` ending in `_demo` with TLS, enable `ONE_DAY_DEMO=1`, and set `ONE_DAY_DEMO_DATABASE` to its exact `hostname[:port]/database_demo`. Run the seed with `node scripts/run-with-env.mjs project script seed-demo.mjs` in that configuration. Production Vercel environments reject demo initialization and hide unapproved examples.

The demo marks prices, staff and bookings as examples. Service and haircut photos ship as local WebP files. To test replacing them, point the R2 settings at a dedicated staging bucket. The haircut editor is under **Cortes** and site image placements are under **Fotografías**.

## Verification

Run `npm ci`, `npm test`, `npm run lint`, `npm run typecheck`, `npm audit`, and `npm run build`. For PostgreSQL and browser coverage, point `BOOKING_TEST_DATABASE_URL` to a migrated disposable localhost database ending in `_qa`, then run `npm test` and `npm run test:browser`. Set `BOOKING_TEST_REAL_R2=1` to test dedicated images on the configured R2 bucket. Set `PLAYWRIGHT_SERVER_MODE=production` to exercise the built server. Screenshots are under `test-results/`.

For populated-demo coverage, set `BOOKING_TEST_DEMO=1` and use a separate disposable `_qa` database with `npm run test:browser -- tests/browser/demo.spec.ts`.

Use `npm run verify:live` with `ONE_DAY_VERIFY_LIVE=1` only on an authorized Neon installation with an empty booking and catalog schema. The script runs the production build on loopback, uses the seeded administrator and cleans up its dedicated records and photo. Use the isolated test commands for an installation with customer or catalog data.

## Vercel

Link the existing Vercel project to this directory and select Node.js 22. Set the runtime variables for the intended environment before deploying. Set `NEXT_PUBLIC_SITE_URL` to the deployment’s HTTPS origin before building. Enter real services and barber profiles through the admin panel before opening reservations. For a preview, set its database and bucket to isolated resources.

```sh
npm ci
npx vercel link
npm run db:migrate
npm run build
npx vercel
```

After preview verification and production migration, deploy the production revision with `npx vercel --prod`. Run `npm run db:seed` only if a fresh database needs its first administrator. To smoke-test production, open the booking page, verify the catalog, sign in, and test photo operations against the preview bucket before enabling production uploads.

## Publish the approved booking catalog

In the staff panel, verify the operating hours in `/admin/ajustes`. Add the actual staff in `/admin/barberos`, assign their services and verify individual shifts. A barber with no individual schedule follows the business hours. Review prices and descriptions in `/admin/servicios`. On a copy initialized from the demo, approve each reviewed example or deactivate or delete it. Review the haircut styles and photos separately. In **Ajustes → Reservaciones en línea**, confirm the review and open the actual agenda. Turning off this switch pauses online bookings while the staff calendar and manual appointments remain available.

Edit **Categoría** in `/admin/servicios` to organize the public catalog. Only categories with published services appear in the filters. A service with no category still appears under **Todos los servicios**.

For a new catalog there is also an idempotent import. Provide a private JSON file with `barbers` and `services` arrays. Each barber requires a stable lowercase `id` and `name`, with optional `bio` and `specialties`. Each service requires a stable `id`, `name`, `description`, and integer `priceCents`, with optional `displayOrder`. Use only verified staff and approved service prices. The command previews by default and publishes with `--apply`. It preserves existing records and rejects a different catalog.

```sh
npm run db:catalog -- path/to/approved-catalog.json
npm run db:catalog -- path/to/approved-catalog.json --apply
```

Apply the additive site-photo migration with `npm run db:migrate` before using `/admin/fotos`. The defaults remain available as illustrated photographs. The initial R2 setup in this document covers editorial uploads as well. [Photography credits](PHOTO-CREDITS.md)

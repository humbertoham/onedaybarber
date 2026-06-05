# ONE DAY Barbería

Next.js foundation for the ONE DAY Barbería website and booking platform.

## Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Phase 1 Scope

- Premium public website in Spanish.
- Booking flow UI foundation at `/reservar`.
- Admin dashboard shells at `/admin` and related admin routes.
- Mock services and barbers centralized in `src/data`.
- TypeScript booking/domain types in `src/lib/types.ts`.
- Neon PostgreSQL planning schema in `src/db/schema.sql`.
- Existing auth, Prisma, Mercado Pago webhook/API code, tests, and booking logic preserved for review and Phase 2 adaptation.

## Phase 2 Notes

Connect the booking flow to Neon, migrate/adapt Prisma models, protect admin routes with role-based checks, implement schedule blocking, real appointment creation, cancellation rules, no-show fee logic, and Mercado Pago preferences/payment status.

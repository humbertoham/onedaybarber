export { prisma } from "@/lib/prisma";

// TODO Phase 2: introduce barbershop-specific Prisma models or migrations once the
// final Neon schema is approved. The existing Prisma client is preserved because
// auth, payments, admin APIs, and legacy booking logic already depend on it.

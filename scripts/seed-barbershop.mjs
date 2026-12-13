import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";

const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD;
const name = process.env.SEED_ADMIN_NAME?.trim() || "ONE DAY Admin";
const flags = process.argv.slice(2);
const sync = flags[0] === "--sync";
const apply = sync && flags[1] === "--apply";

if (flags.length !== (apply ? 2 : sync ? 1 : 0) ||
    !z.email().max(254).safeParse(email).success || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
  console.error("Use the configured SEED_ADMIN_EMAIL and a password of at least 12 characters and at most 72 bytes.");
  process.exit(1);
}

class AdminSetupError extends Error {}
const prisma = new PrismaClient();
try {
  const message = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"admin-setup:" + email}, 0))`;
    const accounts = await db.user.findMany({
      where: { email: { equals: email, mode: "insensitive" } }, take: 2,
      select: { id: true, role: true, isActive: true, passwordHash: true },
    });
    if (accounts.length > 1) throw new AdminSetupError("Multiple accounts match this address. Resolve the duplicate before initializing credentials.");
    const user = accounts[0];
    if (!user) {
      if (sync) throw new AdminSetupError("The configured administrator was not found. Run npm run db:seed to initialize the account.");
      await db.user.create({ data: { email, name, passwordHash: await bcrypt.hash(password, 12), role: "SUPER_ADMIN" } });
      return "Administrator created.";
    }
    if (!user.isActive || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      throw new AdminSetupError("The address belongs to an inactive or non-administrator account. Its role and credentials were preserved.");
    }
    if (await bcrypt.compare(password, user.passwordHash)) return "The configured credentials match the existing administrator.";
    if (!sync) throw new AdminSetupError("The configured password does not match the administrator. Run npm run db:admin:sync to review recovery.");
    if (!apply) return "The configured password differs. Run npm run db:admin:sync -- --apply if you intend to replace the existing hash.";
    const changed = await db.user.updateMany({
      where: { id: user.id, role: user.role, isActive: true, passwordHash: user.passwordHash },
      data: { passwordHash: await bcrypt.hash(password, 12) },
    });
    if (!changed.count) throw new AdminSetupError("The administrator changed during recovery. Check the account and try again.");
    await db.adminAuditLog.create({ data: { action: "ADMIN_PASSWORD_SYNC", entityType: "User", entityId: user.id } });
    return "Administrator password synchronized.";
  }, { maxWait: 8_000, timeout: 15_000 });
  console.info(message);
} catch (error) {
  console.error(error instanceof AdminSetupError ? error.message : "Administrator setup could not reach or update the configured database.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

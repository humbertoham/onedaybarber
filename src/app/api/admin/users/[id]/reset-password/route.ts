import { NextRequest, NextResponse } from "next/server";

import { logAdminAudit } from "@/lib/admin-audit";
import { hash } from "@/lib/hash";
import {
  buildUserAuditMetadata,
  passwordPolicyMessage,
  validatePassword,
} from "@/lib/user-management";

import {
  getUserFromSession,
  prisma,
  requireSuperAdmin,
} from "../../../_utils";

export const runtime = "nodejs";

/**
 * POST /api/admin/users/:id/reset-password
 *
 * Body: { password }
 * Permissions: SUPER_ADMIN only.
 *
 * The SUPER_ADMIN provides a temporary password (Option A in the Phase 7
 * brief). The handler:
 *   - validates the new password against the policy,
 *   - hashes it with bcrypt,
 *   - persists the hash to the user record,
 *   - logs USER_PASSWORD_RESET in the audit log without leaking the password
 *     or the hash.
 *
 * The SUPER_ADMIN must share the temporary password with the staff member
 * through a secure out-of-band channel.
 *
 * TODO Phase 8: add forcePasswordChange flag, optional reset-by-token email
 * flow, and automatic invalidation of refresh tokens on password change.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireSuperAdmin(req);
  if (authError) return authError;

  const { id } = await context.params;
  if (!id) return NextResponse.json({ error: "INVALID_ID" }, { status: 400 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const data = (body ?? {}) as Record<string, unknown>;
  const passwordCheck = validatePassword(data.password);
  if (!passwordCheck.ok) {
    return NextResponse.json(
      {
        error: passwordCheck.code,
        message: passwordPolicyMessage(passwordCheck.code),
      },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, role: true, isActive: true },
  });
  if (!target) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }

  const passwordHash = await hash(String(data.password));

  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash },
  });

  const actor = await getUserFromSession(req);

  await logAdminAudit(prisma, {
    actorId: actor?.id ?? null,
    action: "USER_PASSWORD_RESET",
    entityType: "User",
    entityId: target.id,
    metadata: buildUserAuditMetadata({
      targetUserId: target.id,
      targetEmail: target.email,
    }),
  });

  return NextResponse.json({ ok: true });
}

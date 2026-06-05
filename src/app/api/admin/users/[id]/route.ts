import type { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { logAdminAudit } from "@/lib/admin-audit";
import { parseRole } from "@/lib/roles";
import {
  assertNotLastSuperAdmin,
  buildUserAuditMetadata,
  normalizeName,
} from "@/lib/user-management";

import { getUserFromSession, prisma, requireSuperAdmin } from "../../_utils";

export const runtime = "nodejs";

type LastSuperAdminError = Error & {
  code?: "LAST_SUPER_ADMIN_DEMOTION" | "LAST_SUPER_ADMIN_DEACTIVATION";
};

function isLastSuperAdminError(error: unknown): error is LastSuperAdminError {
  if (!(error instanceof Error)) return false;
  const code = (error as LastSuperAdminError).code;
  return code === "LAST_SUPER_ADMIN_DEMOTION" || code === "LAST_SUPER_ADMIN_DEACTIVATION";
}

/**
 * PATCH /api/admin/users/[id]
 *
 * Body: { name?, role?, isActive? }
 * Permissions: SUPER_ADMIN only.
 *
 * Email updates are intentionally NOT exposed in this phase since email
 * is the login identity. TODO Phase 8: implement email rotation with
 * verification + audit.
 */
export async function PATCH(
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
  let incomingName: string | undefined;
  if (data.name !== undefined) {
    const normalized = normalizeName(data.name);
    if (!normalized) {
      return NextResponse.json({ error: "INVALID_NAME" }, { status: 400 });
    }
    incomingName = normalized;
  }

  let incomingRole: Role | undefined;
  if (data.role !== undefined) {
    const parsed = parseRole(data.role) as Role | null;
    if (!parsed) {
      return NextResponse.json({ error: "INVALID_ROLE" }, { status: 400 });
    }
    incomingRole = parsed;
  }

  const incomingActive =
    typeof data.isActive === "boolean" ? data.isActive : undefined;

  if (
    incomingName === undefined &&
    incomingRole === undefined &&
    incomingActive === undefined
  ) {
    return NextResponse.json({ error: "EMPTY_PATCH" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });
  if (!target) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }

  const actor = await getUserFromSession(req);

  // Self-protection: a SUPER_ADMIN cannot demote / deactivate themselves
  // if they are the only active SUPER_ADMIN. The generic guard below
  // catches this too, but we surface a clearer error.
  if (actor && actor.id === target.id) {
    if (incomingRole && incomingRole !== "SUPER_ADMIN" && target.role === "SUPER_ADMIN") {
      try {
        await assertNotLastSuperAdmin(prisma, target, { newRole: incomingRole });
      } catch (error) {
        if (isLastSuperAdminError(error)) {
          await logAdminAudit(prisma, {
            actorId: actor.id,
            action: "LAST_SUPER_ADMIN_ACTION_BLOCKED",
            entityType: "User",
            entityId: target.id,
            metadata: buildUserAuditMetadata({
              targetUserId: target.id,
              targetEmail: target.email,
              oldRole: target.role,
              newRole: incomingRole,
              reason: "self_demotion",
            }),
          });
          return NextResponse.json(
            { error: "LAST_SUPER_ADMIN_DEMOTION" },
            { status: 409 }
          );
        }
        throw error;
      }
    }
    if (incomingActive === false && target.isActive && target.role === "SUPER_ADMIN") {
      try {
        await assertNotLastSuperAdmin(prisma, target, { newActive: false });
      } catch (error) {
        if (isLastSuperAdminError(error)) {
          await logAdminAudit(prisma, {
            actorId: actor.id,
            action: "LAST_SUPER_ADMIN_ACTION_BLOCKED",
            entityType: "User",
            entityId: target.id,
            metadata: buildUserAuditMetadata({
              targetUserId: target.id,
              targetEmail: target.email,
              oldActive: target.isActive,
              newActive: false,
              reason: "self_deactivation",
            }),
          });
          return NextResponse.json(
            { error: "LAST_SUPER_ADMIN_DEACTIVATION" },
            { status: 409 }
          );
        }
        throw error;
      }
    }
  }

  // Generic last-super-admin guard for any actor.
  try {
    await assertNotLastSuperAdmin(prisma, target, {
      newRole: incomingRole ?? undefined,
      newActive: incomingActive,
    });
  } catch (error) {
    if (isLastSuperAdminError(error)) {
      await logAdminAudit(prisma, {
        actorId: actor?.id ?? null,
        action: "LAST_SUPER_ADMIN_ACTION_BLOCKED",
        entityType: "User",
        entityId: target.id,
        metadata: buildUserAuditMetadata({
          targetUserId: target.id,
          targetEmail: target.email,
          oldRole: target.role,
          newRole: incomingRole ?? undefined,
          oldActive: target.isActive,
          newActive: incomingActive,
        }),
      });
      return NextResponse.json({ error: error.code }, { status: 409 });
    }
    throw error;
  }

  const update: {
    name?: string;
    role?: Role;
    isActive?: boolean;
  } = {};
  if (incomingName !== undefined) update.name = incomingName;
  if (incomingRole !== undefined) update.role = incomingRole;
  if (incomingActive !== undefined) update.isActive = incomingActive;

  const updated = await prisma.user.update({
    where: { id: target.id },
    data: update,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      updatedAt: true,
    },
  });

  // Audit: granular per-action logs.
  if (incomingName !== undefined && incomingName !== target.name) {
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "USER_UPDATED",
      entityType: "User",
      entityId: updated.id,
      metadata: buildUserAuditMetadata({
        targetUserId: updated.id,
        targetEmail: updated.email,
        oldName: target.name,
        newName: updated.name,
      }),
    });
  }

  if (incomingRole !== undefined && incomingRole !== target.role) {
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "USER_ROLE_CHANGED",
      entityType: "User",
      entityId: updated.id,
      metadata: buildUserAuditMetadata({
        targetUserId: updated.id,
        targetEmail: updated.email,
        oldRole: target.role,
        newRole: updated.role,
      }),
    });
    if (updated.role === "SUPER_ADMIN" && target.role !== "SUPER_ADMIN") {
      await logAdminAudit(prisma, {
        actorId: actor?.id ?? null,
        action: "SUPER_ADMIN_CREATED",
        entityType: "User",
        entityId: updated.id,
        metadata: buildUserAuditMetadata({
          targetUserId: updated.id,
          targetEmail: updated.email,
          oldRole: target.role,
          newRole: updated.role,
          reason: "promotion",
        }),
      });
    }
  }

  if (incomingActive !== undefined && incomingActive !== target.isActive) {
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: incomingActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      entityType: "User",
      entityId: updated.id,
      metadata: buildUserAuditMetadata({
        targetUserId: updated.id,
        targetEmail: updated.email,
        oldActive: target.isActive,
        newActive: updated.isActive,
      }),
    });

    // TODO Phase 8: invalidate active sessions for deactivated users.
    // Current JWT cookies stay valid until they expire (7 days), but every
    // server check (admin layout, requireAdmin, /api/auth/me) re-reads
    // user.isActive from the DB and rejects the request, so deactivation
    // takes effect on the next request.
  }

  return NextResponse.json({ item: updated });
}

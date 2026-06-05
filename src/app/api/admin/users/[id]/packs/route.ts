import { NextRequest, NextResponse } from "next/server";
import { prisma, requireAdmin } from "../../../_utils";
import { getAuthFromRequest } from "@/lib/auth";
import { logAdminAudit } from "@/lib/admin-audit";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

function json(status: number, body: any) {
  return NextResponse.json(body, { status });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const auth = await requireAdmin(req);
    if (auth) return auth;
    const actorId = (await getAuthFromRequest(req))?.sub ?? null;

    const { id: userId } = await ctx.params;
    const body = await req.json().catch(() => null);
    const packId = (body as { packId?: unknown } | null)?.packId;

    if (!packId || typeof packId !== "string") {
      return json(400, {
        ok: false,
        message: "packId requerido",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      return json(404, {
        ok: false,
        message: "Usuario no encontrado",
      });
    }

    const pack = await prisma.pack.findUnique({
      where: { id: packId },
    });

    if (!pack) {
      return json(400, {
        ok: false,
        message: "Paquete inválido",
      });
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + pack.validityDays);

    const result = await prisma.$transaction(async (tx) => {
      const purchase = await tx.packPurchase.create({
        data: {
          userId,
          packId: pack.id,
          classesLeft: pack.classes,
          expiresAt,
        },
      });

      await tx.tokenLedger.create({
        data: {
          userId,
          packPurchaseId: purchase.id,
          delta: pack.classes,
          reason: "PURCHASE_CREDIT",
        },
      });

      const payment = await tx.payment.create({
        data: {
          provider: "ADMIN",
          status: "APPROVED",
          amount: pack.price,
          currency: "MXN",
          userId,
          packPurchase: {
            connect: { id: purchase.id },
          },
        },
      });

      await logAdminAudit(tx, {
        actorId,
        action: "PACK_PURCHASE_GRANTED",
        entityType: "PackPurchase",
        entityId: purchase.id,
        metadata: {
          userId,
          packId: pack.id,
          paymentId: payment.id,
          classesGranted: pack.classes,
          amount: pack.price,
          expiresAt: expiresAt.toISOString(),
        },
      });

      return purchase;
    });

    return json(200, {
      ok: true,
      purchase: {
        id: result.id,
        packId: pack.id,
        packName: pack.name,
        classes: pack.classes,
        expiresAt: result.expiresAt,
      },
    });
  } catch (error) {
    console.error("ADMIN_USER_PACK_GRANT_ERROR", error);
    return json(500, {
      ok: false,
      message: "No se pudo asignar el paquete",
    });
  }
}

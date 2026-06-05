import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/app/api/admin/_utils";
import { getAuthFromRequest } from "@/lib/auth";
import { logAdminAudit } from "@/lib/admin-audit";

export const runtime = "nodejs";

function j(status: number, body: any) {
  return NextResponse.json(body, { status });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth) return auth;
    const actorId = (await getAuthFromRequest(req))?.sub ?? null;

    const { userId, packId, note } = await req.json();

    if (!userId || !packId) return j(400, { error: "Missing userId or packId" });

    const [user, pack] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true } }),
      prisma.pack.findUnique({ where: { id: packId } }),
    ]);

    if (!user) return j(404, { error: "User not found" });
    if (!pack) return j(404, { error: "Pack not found" });

    // Calcula expiración (hoy + validityDays)
    const now = new Date();
    const expiresAt = new Date(now.getTime());
    expiresAt.setDate(expiresAt.getDate() + pack.validityDays);

    const result = await prisma.$transaction(async (tx) => {
      // 1) Payment APPROVED (proveedor MERCADOPAGO para mantener el enum)
      const payment = await tx.payment.create({
        data: {
          provider: "MERCADOPAGO",
          status: "APPROVED",
          amount: pack.price,
          currency: "MXN",
          userId: user.id,
          // Campos MP en null; tag para identificar que fue venta manual
          mpExternalRef: "ADMIN_MANUAL",
          mpRaw: { source: "admin_manual", note: note ?? null, packId: pack.id, userId: user.id },
        }
      });

      // 2) PackPurchase
      const purchase = await tx.packPurchase.create({
        data: {
          userId: user.id,
          packId: pack.id,
          classesLeft: pack.classes,
          expiresAt,
          paymentId: payment.id, // 1–1
        }
      });

      // 3) TokenLedger (+classes)
      await tx.tokenLedger.create({
        data: {
          userId: user.id,
          packPurchaseId: purchase.id,
          delta: pack.classes,
          reason: "PURCHASE_CREDIT",
        }
      });

      await logAdminAudit(tx, {
        actorId,
        action: "MANUAL_PURCHASE_CREATED",
        entityType: "PackPurchase",
        entityId: purchase.id,
        metadata: {
          userId: user.id,
          packId: pack.id,
          paymentId: payment.id,
          classesGranted: pack.classes,
          amount: pack.price,
          expiresAt: expiresAt.toISOString(),
          note: typeof note === "string" ? note.slice(0, 200) : null,
        },
      });

      return { payment, purchase };
    });

    return j(201, {
      ok: true,
      paymentId: result.payment.id,
      packPurchaseId: result.purchase.id,
      expiresAt,
      classesLeft: pack.classes,
      amount: pack.price,
    });
  } catch (err: any) {
    console.error("manual-purchase error:", err);
    return j(500, { error: "INTERNAL_ERROR" });
  }
}

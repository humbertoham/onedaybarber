// src/app/api/checkout-links/route.ts
import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import {
  EnvValidationError,
  assertMercadoPagoRuntimeEnv,
  getMercadoPagoAccessToken,
  isProductionMercadoPagoAccessToken,
} from "@/lib/env-validation";
import { prisma } from "@/lib/prisma";
import { MercadoPagoConfig, Preference } from "mercadopago";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function j(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status });
}

// ───────────────────────────────────────────────────────────────────────────────
// Helpers
// ───────────────────────────────────────────────────────────────────────────────
function getBaseUrl(req: Request) {
  const env =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.APP_BASE_URL?.trim();
  const hdr =
    req.headers.get("x-forwarded-origin")?.trim() ||
    req.headers.get("origin")?.trim() ||
    "";
  let fromReq: string | undefined;
  try { fromReq = new URL(req.url).origin; } catch {}
  return env || hdr || fromReq || "";
}

function isHttpsPublic(url: string) {
  return /^https:\/\//i.test(url) && !/(localhost|127\.0\.0\.1)/i.test(url);
}

// detecta dominios productivos de MP (mx, ar, br, etc.)
function isProdInitPoint(url: string | undefined) {
  if (!url) return false;
  return /^https:\/\/www\.mercadopago\.com([a-z\.]*)?\/checkout\//i.test(url);
}

export async function POST(req: Request) {
  try {
    const auth = await getAuthFromRequest(req);
    if (!auth?.sub) return j(401, { error: "UNAUTHORIZED" });

    const body = await req.json().catch(() => null);
    const packId =
      body && typeof body === "object" && typeof body.packId === "string"
        ? body.packId.trim()
        : "";

    // ── Validaciones básicas
    if (!packId) return j(400, { error: "PACK_ID_REQUIRED" });

    try {
      assertMercadoPagoRuntimeEnv(process.env, {
        requireWebhookSecret: process.env.NODE_ENV === "production",
      });
    } catch (error) {
      if (error instanceof EnvValidationError) {
        console.error("CHECKOUT_LINKS_MP_ENV_INVALID", {
          missing: error.result.missing,
          errors: error.result.errors,
        });
      }
      return j(500, {
        error: "PAYMENT_CONFIG_MISSING",
        message: "Mercado Pago no está configurado para recibir pagos en línea.",
      });
    }
    const token = getMercadoPagoAccessToken();

    const pack = await prisma.pack.findUnique({
      where: { id: packId },
      select: {
        id: true,
        name: true,
        classes: true,
        price: true,
        validityDays: true,
        classesLabel: true,
        isActive: true,
        isVisible: true,
        oncePerUser: true,
      },
    });
    if (!pack) return j(404, { error: "PACK_NOT_FOUND" });
    if (!pack.isActive || !pack.isVisible) {
      return j(409, { error: "PACK_NOT_AVAILABLE" });
    }
    if (typeof pack.price !== "number" || pack.price <= 0) {
      return j(400, { error: "INVALID_PACK_PRICE" });
    }

    if (pack.oncePerUser) {
      const existingPurchase = await prisma.packPurchase.findFirst({
        where: {
          userId: auth.sub,
          packId: pack.id,
        },
        select: { id: true },
      });

      if (existingPurchase) {
        return j(409, { error: "PACK_ALREADY_PURCHASED" });
      }
    }

    // ── Base URL (forzamos dominio público HTTPS en prod)
    const baseUrl = getBaseUrl(req);
    if (!isHttpsPublic(baseUrl)) {
      return j(400, {
        error: "INVALID_BASE_URL_FOR_PRODUCTION",
        message: "La URL pública del sitio no está configurada correctamente.",
      });
    }

    // ── Chequeos de credenciales/entorno
    const allowSandbox = process.env.ALLOW_SANDBOX === "1";
    if (!allowSandbox && !isProductionMercadoPagoAccessToken(token)) {
      console.error("CHECKOUT_LINKS_NON_PROD_TOKEN");
      return j(409, {
        error: "NON_PROD_TOKEN",
        message: "Mercado Pago no está configurado para cobrar en producción.",
      });
    }

    const backUrls = {
      success: `${baseUrl}/clases`,
      failure: `${baseUrl}/precios`,
      pending: `${baseUrl}/`,
    };

    // ── Registros locales
    const link = await prisma.checkoutLink.create({
      data: {
        code: crypto.randomUUID().slice(0, 8),
        status: "CREATED",
        packId,
        userId: auth.sub,
        successUrl: backUrls.success,
        failureUrl: backUrls.failure,
        pendingUrl: backUrls.pending,
      },
    });

    const payment = await prisma.payment.create({
      data: {
        provider: "MERCADOPAGO",
        status: "PENDING",
        amount: pack.price,
        currency: "MXN",
        userId: auth.sub,
        checkoutLink: { connect: { id: link.id } },
      },
    });

    // ── Mercado Pago
    const client = new MercadoPagoConfig({ accessToken: token });
    const preference = new Preference(client);

    // external_reference ÚNICO y no vacío (requisito de MP)
    const externalRef = [
      auth.sub,
      packId,
      payment.id,
      crypto.randomUUID(),
    ].join("|");

    const prefBody: any = {
      items: [
        {
          id: pack.id,
          title: pack.name,
          quantity: 1,
          unit_price: pack.price,
          currency_id: "MXN",
          description: pack.classesLabel ?? undefined,
        },
      ],
      back_urls: backUrls,
      external_reference: externalRef, // ✅ obligatorio
      metadata: {
        userId: auth.sub,
        packId,
        paymentId: payment.id,
        checkoutLinkId: link.id,
        packClasses: pack.classes,
        packValidityDays: pack.validityDays,
      },
      notification_url: `${baseUrl}/api/webhooks/mercadopago`,
      auto_return: "approved",
      // ⚠️ NO incluir payment_methods con { id: "" } ni arrays vacíos si no necesitas exclusiones
    };

    let pref: any;
    try {
      pref = await preference.create({ body: prefBody });
    } catch (mpErr: any) {
      const detail = {
        message: mpErr?.message,
        status: mpErr?.status,
        cause: mpErr?.cause,
        error: mpErr?.error,
      };

      // Clasificación de errores comunes
      const isInvalidToken =
        detail?.error === "bad_request" &&
        (detail?.cause?.some?.((c: any) => /invalid_token/i.test(c?.code || c?.description || "")) ||
         /invalid_token/i.test(String(detail?.message)));

      const code = isInvalidToken ? 401 : 502;
      const error =
        isInvalidToken ? "MP_INVALID_ACCESS_TOKEN" : "MP_PREFERENCE_CREATE_FAILED";

      console.error("MP preference.create error:", detail);
      return j(code, {
        error,
        message: isInvalidToken
          ? "Mercado Pago no está configurado correctamente."
          : "Mercado Pago no pudo iniciar el checkout. No se hizo ningún cargo.",
      });
    }

    // ── Validaciones de respuesta MP
    const liveMode = Boolean(pref?.live_mode);
    const initPoint: string | undefined = pref?.init_point;
    const sandboxInit: string | undefined = pref?.sandbox_init_point;

    const hasInitPoint = typeof initPoint === "string" && initPoint.length > 0;
    const hasSandboxInit = typeof sandboxInit === "string" && sandboxInit.length > 0;
    const initPointIsProd = isProdInitPoint(initPoint);

    // Modo estricto: solo bloqueo si NO es live y además NO hay init_point productivo
    if (!allowSandbox && !liveMode && !initPointIsProd) {
      console.error("Preference no productiva en modo estricto:", {
        prefId: pref?.id,
        liveMode,
        init_point: initPoint,
        sandbox_init_point: sandboxInit,
      });
      return j(409, {
        error: "PREFERENCE_NOT_LIVE",
        message: "Mercado Pago no está configurado para cobrar en producción.",
      });
    }

    if (!hasInitPoint) {
      console.error("Preference sin init_point utilizable:", {
        prefId: pref?.id,
        liveMode,
        hasSandboxInit,
        prefKeys: Object.keys(pref || {}),
      });
      return j(500, {
        error: "PREFERENCE_WITHOUT_INIT_POINT",
        message: "Mercado Pago no pudo iniciar el checkout. No se hizo ningún cargo.",
      });
    }

    // ── Persistencia
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        mpPreferenceId: pref?.id ?? null,
        mpInitPoint: initPoint!,
        mpExternalRef: externalRef,
        mpRaw: pref as any,
      },
    });

    await prisma.checkoutLink.update({
      where: { id: link.id },
      data: { paymentId: payment.id, status: "OPEN" },
    });

    return j(200, { checkoutUrl: initPoint!, code: link.code });
  } catch (e: any) {
    console.error("CHECKOUT_LINKS_POST_FATAL:", e);
    return j(500, { error: "INTERNAL_ERROR" });
  }
}

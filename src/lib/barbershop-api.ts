import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { BarbershopError } from "@/lib/barbershop";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function barbershopErrorResponse(error: unknown) {
  if (error instanceof BarbershopError) {
    return json({ error: error.code, message: error.message, conflicts: error.conflicts }, error.status);
  }
  if (error instanceof ZodError || error instanceof SyntaxError) {
    return json({ error: "INVALID_INPUT", message: "Revisa los campos y vuelve a intentarlo. Las citas empiezan a la hora en punto." }, 400);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
    return json({ error: "NOT_FOUND", message: "No se encontró el registro." }, 404);
  }
  console.error("BARBERSHOP_REQUEST_FAILED", error instanceof Error ? error.name : "UnknownError");
  return json({ error: "UNAVAILABLE", message: "No pudimos completar la solicitud. Intenta de nuevo." }, 503);
}

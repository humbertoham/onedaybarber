import { PrismaClient } from "@prisma/client";
import { test, expect, type Locator } from "@playwright/test";
import { BUSINESS_TIME_ZONE } from "../../src/lib/constants";

const name = "Cliente QA demostración";
const service = "demo-servicio-barba";
const barber = "demo-barbero-03";
const dateName = new Intl.DateTimeFormat("es-MX", { dateStyle: "full", timeZone: "UTC" });

async function imagesLoaded(root: Locator, expected: number) {
  const images = root.locator("img");
  await expect(images).toHaveCount(expected);
  for (const item of await images.all()) {
    await item.scrollIntoViewIfNeeded();
    await expect.poll(() => item.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
}

test("seeded demonstration is populated, bookable and editable", async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const db = new PrismaClient({ datasourceUrl: process.env.BOOKING_TEST_DATABASE_URL });
  const admin = await page.request.post("/api/auth/login", {
    data: { email: "booking-browser-qa@example.test", password: "booking-browser-test-password" },
  });
  expect(admin.ok()).toBeTruthy();
  let bookedId: string | undefined;
  let bookToken: string | undefined;
  let haircutId: string | undefined;
  const original = await db.service.findUniqueOrThrow({ where: { id: service } });

  try {
    expect(await db.service.count({ where: { isDemo: true } })).toBe(8);
    expect(await db.haircutStyle.count({ where: { isDemo: true } })).toBe(12);
    expect(await db.barber.count({ where: { isDemo: true } })).toBe(3);
    await page.goto("/");
    await expect(page.getByText("Demostración · Precios, perfiles y reservas de prueba")).toBeVisible();
    const homepage = page.getByRole("region", { name: "Agenda tu cita" });
    await expect(homepage.locator('[data-status="available"]').first()).toBeVisible();
    await page.screenshot({ path: info.outputPath("home-mobile.png") });

    await page.goto("/servicios");
    await imagesLoaded(page.locator(".service-catalog-grid"), 8);
    const row = page.locator("#" + service);
    await expect(row).toContainText("$150");
    await row.getByText("Qué incluye").click();
    await expect(row.getByText("Revisamos qué largo", { exact: false })).toBeVisible();
    await page.goto("/cortes");
    await imagesLoaded(page.locator(".cuts-grid"), 12);
    await expect(page.getByRole("heading", { name: "Mullet", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
    await page.goto("/barberos");
    await expect(page.getByText("Perfil de demostración")).toHaveCount(3);

    await page.goto("/calendario");
    const agenda = page.getByRole("region", { name: "Disponibilidad para reservar" });
    await agenda.getByLabel("Servicio").selectOption(service);
    await expect(agenda.getByLabel("Barbero").locator("option")).toHaveCount(2);
    expect((await page.request.get("/api/availability/calendar?" +
      new URLSearchParams({ serviceId: service, barberId: "demo-barbero-01", date: "2027-01-01" }))).status()).toBe(404);
    await agenda.getByLabel("Barbero").selectOption(barber);
    await expect(agenda.locator('[data-status="available"]').first()).toBeVisible();
    const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_TIME_ZONE, dateStyle: "short" }).format(new Date());
    const minDate = new Date(localDate + "T00:00:00Z");
    minDate.setUTCDate(minDate.getUTCDate() + 3);
    const month = minDate.toISOString().slice(0, 7);
    if (month !== localDate.slice(0, 7)) await agenda.getByRole("button", { name: "Mes siguiente" }).click();
    const limits = await (await page.request.get("/api/availability/calendar?" + new URLSearchParams({ serviceId: service, barberId: barber, month }))).json();
    const date = limits.days.find((day: { date: string; status: string }) =>
      day.date >= minDate.toISOString().slice(0, 10) && day.status === "available").date as string;
    await agenda.getByRole("button", { name: dateName.format(new Date(date + "T00:00:00Z")), exact: true }).click();
    const params = new URLSearchParams({ serviceId: service, barberId: barber, date });
    const slots = async () => ((await (await page.request.get("/api/availability/calendar?" + params)).json()).slots as { value: string; label: string }[]);
    const chosen = (await slots())[0];
    await agenda.getByRole("button", { name: chosen.label, exact: true }).click();
    await page.screenshot({ path: info.outputPath("calendar-mobile.png") });
    await agenda.getByRole("link", { name: "Reservar este horario" }).click();
    await expect(page.getByRole("heading", { name: "Tus datos" })).toBeVisible();
    await page.getByLabel("Nombre completo").fill(name);
    await page.getByLabel("Teléfono").fill("5501010303");
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Confirmar reservación" }).click();
    await expect(page).toHaveURL(/\/reservar\/exito\//);
    bookToken = new URL(page.url()).pathname.split("/").at(-1);
    const saved = await db.appointment.findFirstOrThrow({
      where: { barberId: barber, serviceId: service, appointmentDate: new Date(date), startTime: chosen.value, status: "CONFIRMED" },
    });
    bookedId = saved.id;
    expect(saved.scheduledTimeZone).toBe(BUSINESS_TIME_ZONE);
    expect((await slots()).some(({ value }) => value === chosen.value)).toBe(false);
    await page.goto("/cancelar/" + bookToken);
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Cancelar cita" }).click();
    await expect.poll(async () => (await db.appointment.findUniqueOrThrow({ where: { id: saved.id } })).status).toBe("CANCELLED");
    expect((await slots()).some(({ value }) => value === chosen.value)).toBe(true);
    bookToken = undefined;

    await page.goto("/admin/servicios");
    await page.locator("article").filter({ has: page.getByRole("heading", { name: original.name, exact: true }) })
      .getByRole("button", { name: "Editar servicio" }).click();
    await page.getByLabel("Precio en pesos (MXN)").fill("155");
    await page.getByRole("button", { name: "Guardar servicio" }).click();
    await expect(page.getByText("Servicio guardado.", { exact: true })).toBeVisible();
    await page.goto("/servicios");
    await expect(page.locator("#" + service)).toContainText("$155");

    await page.goto("/admin/cortes");
    await page.getByRole("button", { name: "Nuevo estilo" }).click();
    await page.getByLabel("Nombre", { exact: true }).fill("Estilo QA");
    await page.getByLabel("Descripción corta").fill("Descripción de prueba");
    await page.getByLabel("Características del corte").fill("Característica de prueba");
    if (process.env.BOOKING_TEST_REAL_R2 === "1") {
      await page.getByLabel("Foto del corte").setInputFiles("public/images/editorial/style-classic.webp");
      await page.getByLabel("Texto alternativo de la foto").fill("Referencia de corte de prueba");
    }
    await page.getByRole("button", { name: "Guardar estilo" }).click();
    await expect(page.getByText("Estilo guardado.")).toBeVisible();
    haircutId = (await db.haircutStyle.findFirstOrThrow({ where: { name: "Estilo QA" } })).id;
    await page.goto("/cortes");
    await expect(page.getByRole("heading", { name: "Estilo QA", exact: true })).toBeVisible();
    if (process.env.BOOKING_TEST_REAL_R2 === "1") {
      const photo = page.getByRole("img", { name: "Referencia de corte de prueba" });
      await photo.scrollIntoViewIfNeeded();
      await expect(photo).toHaveAttribute("src", /\/haircuts\//);
      await expect.poll(() => photo.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
    await page.goto("/admin/cortes");
    await page.locator("article").filter({ has: page.getByRole("heading", { name: "Estilo QA", exact: true }) })
      .getByRole("button", { name: "Editar estilo" }).click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Eliminar estilo" }).click();
    await expect(page.getByText("Estilo eliminado.")).toBeVisible();
    haircutId = undefined;

    const settings = (await (await page.request.get("/api/admin/settings")).json()).item;
    try {
      await page.goto("/admin/ajustes");
      await page.getByLabel("Abrir agenda en línea").uncheck();
      await page.getByRole("button", { name: "Guardar ajustes" }).click();
      await expect(page.getByText("Ajustes guardados.")).toBeVisible();
      await page.goto("/calendario");
      await expect(page.getByRole("heading", { name: "Agenda en línea cerrada" })).toBeVisible();
      expect((await page.request.get("/api/availability/calendar?" + params)).status()).toBe(409);
      const approval = await page.request.patch("/api/admin/settings", {
        data: { ...settings, onlineBookingEnabled: true, approveBooking: true },
      });
      expect(approval.status()).toBe(409);
      expect((await approval.json()).error).toBe("BOOKING_REVIEW_REQUIRED");
    } finally {
      expect((await page.request.patch("/api/admin/settings", { data: settings })).ok()).toBeTruthy();
    }
  } finally {
    if (bookToken) await page.request.post("/api/appointments/cancel", { data: { token: bookToken } });
    if (bookedId) {
      const row = await db.appointment.delete({ where: { id: bookedId } });
      await db.customer.delete({ where: { id: row.customerId } });
    }
    if (haircutId) await page.request.delete("/api/admin/haircuts/" + haircutId);
    await db.service.update({ where: { id: service }, data: { priceCents: original.priceCents } });
    await db.$disconnect();
  }
});

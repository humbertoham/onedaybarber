import { PrismaClient } from "@prisma/client";
import { expect, test, type Locator } from "@playwright/test";

const widths = [320, 375, 390, 430, 600, 768, 1024, 1280, 1440, 1920];
const longName = "Corte de cabello personalizado con textura, tijera y diseño de contorno para ocasiones especiales";
const previewDescription = "Cada visita comienza revisando la textura y el largo del cabello para acordar el acabado. ";
const lastSentence = "Se revisa el contorno de la nuca al terminar.";

async function measurements(cards: Locator) {
  return cards.evaluateAll((elements) => {
    const first = elements[0]?.getBoundingClientRect();
    const rows: { top: number; entries: { left: number; right: number; height: number; footer: number; photo: number }[] }[] = [];
    for (const element of elements) {
      const box = element.getBoundingClientRect();
      let row = rows.find(({ top }) => Math.abs(box.y - top) < 2);
      if (!row) {
        row = { top: box.y, entries: [] };
        rows.push(row);
      }
      row.entries.push({
        left: box.left, right: box.right, height: box.height,
        footer: element.querySelector(".service-card-footer")!.getBoundingClientRect().bottom,
        photo: element.querySelector(".service-card-media")!.getBoundingClientRect().height,
      });
    }
    return { rows, firstTop: first?.top, pageWidth: document.documentElement.scrollWidth, viewport: innerWidth };
  });
}

test("the catalog balances responsive rows, exposes categories and preserves booking handoffs", async ({ page }, info) => {
  test.setTimeout(100_000);
  const db = new PrismaClient({ datasourceUrl: process.env.BOOKING_TEST_DATABASE_URL });
  const fixturePrefix = "qa-service-layout-" + Date.now().toString(36);
  const category = "Pruebas de catálogo";
  const fixtureCategories = new URLSearchParams({ categoria: category.toLocaleLowerCase("es-MX") });
  const services = page.getByRole("region", { name: "Menú de servicios" });
  const cards = page.locator(".service-catalog-grid > article");

  try {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/servicios", { waitUntil: "domcontentloaded" });
      await expect(cards).toHaveCount(8);
      const result = await measurements(cards);
      expect(result.pageWidth).toBeLessThanOrEqual(width + 1);
      expect(result.firstTop).toBeLessThan(width < 600 ? 505 : 455);
      expect(result.rows[0].entries.length).toBe(width < 600 ? 1 : width < 1024 ? 2 : width < 1440 ? 3 : 4);
      for (const { entries } of result.rows) {
        expect(Math.max(...entries.map(({ height }) => height)) - Math.min(...entries.map(({ height }) => height))).toBeLessThan(2);
        expect(Math.max(...entries.map(({ photo }) => photo)) - Math.min(...entries.map(({ photo }) => photo))).toBeLessThan(2);
        expect(Math.max(...entries.map(({ footer }) => footer)) - Math.min(...entries.map(({ footer }) => footer))).toBeLessThan(2);
      }
      for (const photo of await cards.locator("img").all()) {
        await photo.scrollIntoViewIfNeeded();
        await expect.poll(() => photo.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      }
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: info.outputPath(`servicios-${width}.png`), fullPage: true, animations: "disabled" });
    }

    await page.setViewportSize({ width: 390, height: 900 });
    const navigation = page.getByRole("navigation", { name: "Categorías de servicios" });
    const all = navigation.getByRole("link", { name: "Todos los servicios" });
    const cuts = navigation.getByRole("link", { name: "Cortes", exact: true });
    await all.focus();
    await page.keyboard.press("Tab");
    await expect(cuts).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(cuts).toHaveAttribute("aria-current", "true");
    await expect(cards).toHaveCount(4);
    await navigation.getByRole("link", { name: "Barba", exact: true }).click();
    await expect(cards).toHaveCount(2);
    await navigation.getByRole("link", { name: "Paquetes", exact: true }).click();
    await expect(cards).toHaveCount(1);
    await all.click();
    await expect(cards).toHaveCount(8);
    const serviceLinks = await services.getByRole("link", { name: /^Reservar / }).evaluateAll(
      (links) => links.map((link) => ({ href: link.getAttribute("href")!, label: link.getAttribute("aria-label")! })),
    );
    expect(serviceLinks).toHaveLength(8);
    for (const { href, label } of serviceLinks) {
      await page.goto(href);
      await expect(page.getByRole("button", { pressed: true }).filter({ hasText: label.slice("Reservar ".length) })).toBeVisible();
    }

    await db.service.createMany({ data: Array.from({ length: 12 }, (_, index) => ({
      id: fixturePrefix + "-" + index, category, name: index === 0 ? longName : "Servicio de prueba " + (index + 1),
      description: index === 0 ? previewDescription.repeat(4) + lastSentence : "Servicio de verificación del catálogo.",
      priceCents: [10_000_000, 0, 17550][index % 3], displayOrder: index,
      isActive: false, isBookable: false, ...(index === 1 ? { referencePhoto: "missing-qa-photo.webp" } : {}),
    })) });
    for (const count of [1, 3, 5, 8, 12]) {
      await db.service.updateMany({ where: { id: { startsWith: fixturePrefix }, displayOrder: { lt: count } }, data: { isActive: true } });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/servicios?" + fixtureCategories);
      await expect(cards).toHaveCount(count);
      const result = await measurements(cards);
      expect(result.pageWidth).toBeLessThanOrEqual(1441);
      const last = result.rows.at(-1)!.entries;
      expect(last).toHaveLength(count % 4 || 4);
      expect(Math.abs(last[0].left - (1440 - last.at(-1)!.right))).toBeLessThan(3);
      expect(Math.max(...last.map(({ left, right }) => right - left))).toBeLessThan(320);
      await page.screenshot({ path: info.outputPath(`catalogo-${count}-servicios.png`), fullPage: true, animations: "disabled" });
    }

    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto("/servicios?" + fixtureCategories);
    const longCard = page.getByRole("article", { name: longName });
    await expect(longCard.locator(".service-card-placeholder")).toBeVisible();
    await expect(cards.nth(1).locator(".service-card-placeholder")).toBeVisible();
    await expect(cards.nth(1).getByText("Foto ilustrativa")).toHaveCount(0);
    await expect(longCard.getByText("$100,000 MXN")).toBeVisible();
    await expect(cards.nth(1).getByText("$0 MXN")).toBeVisible();
    await expect(cards.nth(2).getByText("$175.50 MXN")).toBeVisible();
    await expect(longCard.getByText(lastSentence, { exact: false })).toBeHidden();
    await longCard.getByText("Qué incluye").focus();
    await page.keyboard.press("Enter");
    await expect(longCard.getByText(lastSentence, { exact: false })).toBeVisible();
    expect((await measurements(cards)).pageWidth).toBeLessThanOrEqual(321);

    const login = await page.request.post("/api/auth/login", {
      data: { email: "booking-browser-qa@example.test", password: "booking-browser-test-password" },
    });
    expect(login.ok()).toBeTruthy();
    await page.goto("/admin/servicios");
    await page.getByRole("article").filter({ has: page.getByRole("heading", { name: longName, exact: true }) })
      .getByRole("button", { name: "Editar servicio" }).click();
    await page.getByLabel("Categoría").fill("  Servicios   especiales  ");
    await page.getByRole("button", { name: "Guardar servicio" }).click();
    await expect(page.getByText("Servicio guardado.", { exact: true })).toBeVisible();
    await page.goto("/servicios?categoria=servicios+especiales");
    await expect(cards).toHaveCount(1);
    await expect(navigation.getByRole("link", { name: "Servicios especiales" })).toHaveAttribute("aria-current", "true");
  } finally {
    await db.service.deleteMany({ where: { id: { startsWith: fixturePrefix } } });
    await db.$disconnect();
  }
});

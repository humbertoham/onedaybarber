import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";

test.skip(process.env.BOOKING_TEST_REAL_R2 !== "1", "Opt in to dedicated test objects on the configured R2 bucket.");

const slug = randomUUID().slice(0, 8);
const adminEmail = "booking-browser-qa@example.test";
const adminPassword = "booking-browser-test-password";

let db: PrismaClient;
let storage: S3Client;
let session: Awaited<ReturnType<BrowserContext["cookies"]>> = [];

test.beforeAll(async ({ playwright }) => {
  const datasourceUrl = process.env.BOOKING_TEST_DATABASE_URL;
  if (!datasourceUrl) throw new Error("Expected an isolated database for media QA.");
  loadEnvFile();
  db = new PrismaClient({ datasourceUrl });
  storage = new S3Client({
    region: "auto", endpoint: "https://" + process.env.R2_ACCOUNT_ID + ".r2.cloudflarestorage.com",
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
    requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
  });
  const api = await playwright.request.newContext({ baseURL: "http://localhost:3294" });
  try {
    expect((await api.post("/api/auth/login", { data: { email: adminEmail, password: adminPassword } })).status()).toBe(200);
    session = (await api.storageState()).cookies;
  } finally {
    await api.dispose();
  }
});

test.beforeEach(async ({ page }) => { await page.context().addCookies(session); });

test.afterAll(async () => {
  storage?.destroy();
  await db?.$disconnect();
});

async function file(color: string) {
  return { name: "test-photo.png", mimeType: "image/png",
    buffer: await sharp({ create: { width: 90, height: 64, channels: 3, background: color } }).png().toBuffer() };
}

async function loaded(page: Page, name: string) {
  const image = page.locator("article").filter({ has: page.getByRole("heading", { name, exact: true }) }).locator("img").first();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  return image.getAttribute("src");
}

async function assertDelivery(url: string, key: string) {
  const response = await fetch(url, { cache: "no-store" });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/webp");
  const body = new Uint8Array(await response.arrayBuffer());
  expect((await sharp(body).metadata()).format).toBe("webp");
  const object = await storage.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key }));
  expect(object.ContentLength).toBe(body.length);
}

async function assertDeleted(key: string) {
  await expect(storage.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key })))
    .rejects.toMatchObject({ $metadata: { httpStatusCode: 404 } });
}

test("service creation, image upload, editing, and deactivation appear publicly", async ({ page }, info) => {
  test.setTimeout(90_000);
  const name = "Servicio QA imagen " + slug;
  let id: string | undefined;
  try {
    await page.goto("/admin/servicios");
    await page.getByRole("button", { name: "Nuevo servicio" }).click();
    const form = page.locator("form");
    await form.getByLabel("Nombre").fill(name);
    await form.getByLabel("Descripción").fill("Descripción de prueba");
    await form.getByLabel("Precio en pesos (MXN)").fill("203.50");
    await form.getByLabel("Orden de aparición").fill("12");
    await form.getByLabel("Foto del servicio").setInputFiles(await file("#bc6f14"));
    await expect(form.getByRole("img", { name: "Vista previa" })).toBeVisible();
    await page.screenshot({ path: info.outputPath("service-manager.png"), fullPage: true });
    const creation = page.waitForResponse((response) => response.url().endsWith("/api/admin/services") && response.request().method() === "POST");
    await form.getByRole("button", { name: "Guardar servicio" }).click();
    const response = await creation;
    expect(response.status()).toBe(201);
    id = (await response.json()).item.id;
    await expect(page.getByText("Servicio guardado.", { exact: true })).toBeVisible();
    const saved = await db.service.findUniqueOrThrow({ where: { id } });
    expect(saved).toMatchObject({ displayOrder: 12, priceCents: 20350, description: "Descripción de prueba" });
    expect(saved.photoKey).toMatch(/^services\//);
    await page.goto("/servicios");
    await assertDelivery((await loaded(page, name))!, saved.photoKey!);

    await page.goto("/admin/servicios");
    await page.locator("article").filter({ hasText: name }).getByRole("button", { name: "Editar servicio" }).click();
    await form.getByLabel("Descripción").fill("Descripción actualizada");
    await form.getByLabel("Precio en pesos (MXN)").fill("255");
    await form.getByRole("button", { name: "Guardar servicio" }).click();
    await expect(page.getByText("Descripción actualizada", { exact: true })).toBeVisible();
    await page.locator("article").filter({ hasText: name }).getByRole("button", { name: "Editar servicio" }).click();
    await form.getByLabel("Foto del servicio").setInputFiles(await file("#225773"));
    const replacement = page.waitForResponse((response) => response.url().endsWith("/photo") && response.request().method() === "POST");
    await form.getByRole("button", { name: "Guardar servicio" }).click();
    expect((await replacement).status()).toBe(200);
    const updated = await db.service.findUniqueOrThrow({ where: { id } });
    expect(updated.photoKey).not.toBe(saved.photoKey);
    await assertDeleted(saved.photoKey!);
    await page.goto("/servicios");
    await expect(page.getByText("Descripción actualizada", { exact: true })).toBeVisible();
    await assertDelivery((await loaded(page, name))!, updated.photoKey!);

    await page.goto("/admin/servicios");
    await page.locator("article").filter({ hasText: name }).getByRole("button", { name: "Editar servicio" }).click();
    await form.getByRole("checkbox", { name: "Mostrar en el catálogo público" }).uncheck();
    page.on("dialog", (dialog) => dialog.accept());
    await form.getByRole("button", { name: "Quitar foto del servicio" }).click();
    await form.getByRole("button", { name: "Guardar servicio" }).click();
    await expect(page.locator("article").filter({ hasText: name }).getByText(/Inactivo/)).toBeVisible();
    await page.goto("/reservar");
    await expect(page.getByRole("button", { name: new RegExp(name) })).toHaveCount(0);
    expect((await db.service.findUniqueOrThrow({ where: { id } })).photoKey).toBeNull();
    await assertDeleted(updated.photoKey!);
  } finally {
    id ??= (await db.service.findFirst({ where: { name }, select: { id: true } }))?.id;
    if (id) {
      await page.request.delete("/api/admin/services/" + id + "/photo");
      await db.service.deleteMany({ where: { id, name, photoKey: null } });
    }
  }
});

test("barber uploads, refreshes, replaces, and removes a real R2 object", async ({ page }, info) => {
  test.setTimeout(90_000);
  const name = "Barbero QA imagen " + slug;
  let id: string | undefined;
  try {
    await page.goto("/admin/barberos");
    await page.getByRole("button", { name: "Nuevo barbero" }).click();
    const form = page.locator("form");
    await form.getByLabel("Nombre", { exact: true }).fill(name);
    await form.getByLabel("Foto de perfil").setInputFiles(await file("#704c20"));
    await expect(form.locator('img[src^="blob:"]')).toBeVisible();
    await page.screenshot({ path: info.outputPath("image-management.png"), fullPage: true });
    const creation = page.waitForResponse((response) => response.url().endsWith("/api/admin/barbers") && response.request().method() === "POST");
    await form.getByRole("button", { name: "Guardar perfil" }).click();
    const response = await creation;
    expect(response.status()).toBe(201);
    id = (await response.json()).item.id;
    await expect(page.getByText("Perfil guardado.", { exact: true })).toBeVisible();
    const old = await db.barber.findUniqueOrThrow({ where: { id } });
    expect(old.photoKey).toMatch(/^barbers\//);
    await page.goto("/barberos");
    await assertDelivery((await loaded(page, name))!, old.photoKey!);
    await page.reload();
    expect(await loaded(page, name)).toContain(old.photoKey!);

    await page.goto("/admin/barberos");
    await page.locator("article").filter({ hasText: name }).getByRole("button", { name: "Editar perfil" }).click();
    await form.getByLabel("Foto de perfil").setInputFiles(await file("#1f4c94"));
    await form.getByRole("button", { name: "Guardar perfil" }).click();
    await expect(page.getByText("Perfil guardado.", { exact: true })).toBeVisible();
    const current = await db.barber.findUniqueOrThrow({ where: { id } });
    expect(current.photoKey).not.toBe(old.photoKey);
    await assertDeleted(old.photoKey!);
    await page.goto("/barberos");
    await assertDelivery((await loaded(page, name))!, current.photoKey!);

    await page.goto("/admin/barberos");
    await page.locator("article").filter({ hasText: name }).getByRole("button", { name: "Editar perfil" }).click();
    page.once("dialog", (dialog) => dialog.accept());
    await form.getByRole("button", { name: "Quitar foto" }).click();
    await form.getByRole("button", { name: "Guardar perfil" }).click();
    await expect(page.getByText("Perfil guardado.", { exact: true })).toBeVisible();
    expect((await db.barber.findUniqueOrThrow({ where: { id } })).photoKey).toBeNull();
    await assertDeleted(current.photoKey!);
  } finally {
    id ??= (await db.barber.findFirst({ where: { name }, select: { id: true } }))?.id;
    if (id) {
      await page.request.delete("/api/admin/barbers/" + id + "/photo");
      await db.barber.deleteMany({ where: { id, name, photoKey: null } });
    }
  }
});

test("staff uploads, publishes, hides and removes a storefront photograph", async ({ page }) => {
  let key: string | null | undefined;
  try {
    await page.goto("/admin/fotos");
    await expect(page.getByRole("heading", { name: "Fotografías del sitio" })).toBeVisible();
    await page.getByLabel("Espacio de fotografía").selectOption("hero");
    await page.getByLabel("Foto JPEG, PNG o WebP de hasta 3 MB").setInputFiles(await file("#964619"));
    await page.getByLabel("Descripción de la foto").fill("Fotografía de portada de prueba");
    await page.getByRole("button", { name: "Guardar fotografía" }).click();
    await expect(page.getByText("Cambios guardados.")).toBeVisible();
    const row = await db.sitePhoto.findUniqueOrThrow({ where: { id: "hero" } });
    key = row.photoKey;
    expect(key).toMatch(/^site\/hero\//);
    await page.goto("/");
    const publicPhoto = page.getByRole("img", { name: "Fotografía de portada de prueba", exact: true });
    await expect(publicPhoto).toBeVisible();
    await assertDelivery((await publicPhoto.getAttribute("src"))!, key!);

    await page.goto("/admin/fotos");
    await page.getByLabel("Mostrar foto propia si está disponible").uncheck();
    await page.getByRole("button", { name: "Guardar fotografía" }).click();
    await expect(page.getByText("Cambios guardados.")).toBeVisible();
    await page.goto("/");
    await expect(publicPhoto).toHaveCount(0);
    await expect(page.locator(".hero-photo figcaption")).toHaveText("Imagen ilustrativa");
  } finally {
    const row = await db.sitePhoto.findUnique({ where: { id: "hero" } });
    if (row?.photoKey) {
      expect((await page.request.delete("/api/admin/photos/hero")).ok()).toBeTruthy();
      await assertDeleted(row.photoKey);
    }
    await db.sitePhoto.deleteMany({ where: { id: "hero", photoKey: null } });
  }
});

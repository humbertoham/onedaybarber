import { PrismaClient } from "@prisma/client";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { LOCATION } from "../../src/lib/location";
import { BUSINESS_TIME_ZONE } from "../../src/lib/constants";

const email = "booking-browser-qa@example.test";
const password = "booking-browser-test-password";
const dateName = new Intl.DateTimeFormat("es-MX", { dateStyle: "full", timeZone: "UTC" });
const introductionShots = new Map([
  ["/servicios", "services.png"], ["/barberos", "barbers.png"], ["/nosotros", "history.png"], ["/contacto", "location.png"],
  ["/cortes", "haircuts.png"], ["/calendario", "availability.png"],
]);
let service = "";
let barber = "";
let day = "";
let barberId = "";
let serviceId = "";
let cookies: Awaited<ReturnType<BrowserContext["cookies"]>> = [];

function nextBusinessDate() {
  const today = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(today);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  const date = new Date(get("year") + "-" + get("month") + "-" + get("day") + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + 7 + ((8 - date.getUTCDay()) % 7));
  return date.toISOString().slice(0, 10);
}

test.beforeAll(async ({ playwright }) => {
  const api = await playwright.request.newContext({ baseURL: "http://localhost:3294" });
  const loggedIn = await api.post("/api/auth/login", { data: { email, password } });
  expect(loggedIn.ok()).toBeTruthy();
  const tag = Date.now().toString(36);
  service = "Corte móvil " + tag;
  barber = "Barbero móvil " + tag;
  day = nextBusinessDate();
  const catalog = await api.post("/api/admin/services", {
    data: { name: service, description: "Corte de prueba", priceCents: 18650, isActive: true },
  });
  const staff = await api.post("/api/admin/barbers", {
    data: { name: barber, bio: "Perfil de prueba", specialties: ["Fade"], isActive: true },
  });
  expect(catalog.ok()).toBeTruthy();
  expect(staff.ok()).toBeTruthy();
  serviceId = (await catalog.json()).item.id;
  barberId = (await staff.json()).item.id;
  cookies = (await api.storageState()).cookies;
  await api.dispose();
});

async function adminLogin(page: Page) {
  await page.goto("/admin/calendario");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Calendario", exact: true })).toBeVisible();
}

for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
  test("public and admin layouts at " + width + "px", async ({ page }, info) => {
    test.setTimeout(90_000);
    const browserErrors: string[] = [];
    page.on("pageerror", (error) => browserErrors.push(error.name));
    page.on("console", (message) => {
      const url = message.location().url;
      if (message.type() === "error" && (!url || url.startsWith("http://localhost:3294"))) browserErrors.push(message.text());
    });
    await page.setViewportSize({ width, height: 920 });
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    const publicPaths = ["/", "/servicios", "/cortes", "/barberos", "/calendario", "/nosotros", "/contacto", "/privacidad", "/terminos", "/politicas/cancelacion", "/cancelar/invalido", "/reservar/exito/invalido", "/no-autorizado"];
    for (const path of publicPaths) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page.locator("main h1")).toBeVisible();
      expect(await fits(), path).toBeTruthy();
      const capture = introductionShots.get(path);
      if (capture && [375, 390, 768, 1024, 1440, 1920].includes(width)) {
        await page.screenshot({ path: info.outputPath(capture) });
      }
    }
    await page.goto("/reservar");
    await expect(page.getByRole("heading", { name: "Reserva tu cita" })).toBeVisible();
    expect(await fits()).toBeTruthy();
    await page.screenshot({ path: info.outputPath("public.png") });
    await page.goto("/");
    await page.screenshot({ path: info.outputPath("home.png") });
    await page.goto("/admin/login");
    await expect(page.getByRole("heading", { name: "Acceso del equipo" })).toBeVisible();
    expect(await fits()).toBeTruthy();
    await page.context().addCookies(cookies);
    for (const path of ["/admin", "/admin/citas", "/admin/barberos", "/admin/servicios", "/admin/cortes", "/admin/clientes", "/admin/fotos", "/admin/ajustes"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page.locator("main h1")).toBeVisible();
      expect(await fits(), path).toBeTruthy();
      if (path === "/admin" && (width === 390 || width === 1440)) await page.screenshot({ path: info.outputPath("dashboard.png"), fullPage: true });
    }
    await page.goto("/admin/calendario");
    await expect(page.getByRole("heading", { name: "Calendario", exact: true })).toBeVisible();
    await page.getByLabel("Fecha", { exact: true }).fill(day);
    await page.getByRole("combobox", { name: "Barbero", exact: true }).selectOption({ label: barber });
    await expect(page.getByRole("button", { name: "+ Disponible" }).first()).toBeVisible();
    expect(await fits()).toBeTruthy();
    await page.screenshot({ path: info.outputPath("calendar.png") });
    await page.getByRole("combobox", { name: "Vista" }).selectOption("week");
    await expect(page.getByRole("columnheader", { name: new RegExp(barber) }).last()).toBeVisible();
    expect(await fits()).toBeTruthy();
    expect(browserErrors).toEqual([]);
  });
}

test("the public menu is solid white, locks scroll and restores focus", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.context().addCookies(cookies);
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Abrir menú" });
  await trigger.focus();
  await trigger.press("Enter");
  const menu = page.getByRole("dialog", { name: "Menú principal" });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(menu).toHaveCSS("backdrop-filter", "none");
  await expect(menu).toHaveCSS("background-image", "none");
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
  await expect(menu.getByRole("button", { name: "Cerrar menú" })).toBeFocused();
  const bounds = await menu.boundingBox();
  expect(bounds).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await page.screenshot({ path: info.outputPath("mobile-menu.png"), animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole("link", { name: "Contacto" }).click();
  await expect(page).toHaveURL(/\/contacto$/);
  await expect(menu).toBeHidden();
  await expect(page.locator('a[href^="/admin"], a[href^="/login"]')).toHaveCount(0);
});

test("public branding, location and indexing are available without exposing staff routes", async ({ page }, info) => {
  await page.goto("/");
  const map = page.locator("iframe[title*='Google Maps']");
  await expect(map).toHaveAttribute("src", LOCATION.mapEmbed);
  await expect(map).toHaveAttribute("loading", "lazy");
  await expect(page.locator("main address")).toContainText(LOCATION.address);
  await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", /^http:\/\/localhost:3294\/?$/);
  await expect(page.locator('head link[rel="icon"][href*="favicon.ico"]')).toHaveCount(1);
  expect((await page.request.get("/favicon.ico")).ok()).toBeTruthy();
  expect((await page.request.get("/manifest.webmanifest")).ok()).toBeTruthy();
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/contacto</loc>");
  expect(sitemap).toContain("/calendario</loc>");
  expect(sitemap).not.toMatch(/\/admin|\/cancelar|\/reservar\/exito/);
  expect((await page.request.get("/")).headers()["content-security-policy"]).toContain("frame-src https://www.google.com/maps/embed");
  const imagePreview = page.getByRole("button", { name: /^Ampliar imagen/ }).first();
  await imagePreview.press("Enter");
  const gallery = page.getByRole("dialog", { name: "Vista de la galería" });
  await expect(gallery).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(gallery).toBeHidden();
  await expect(imagePreview).toBeFocused();

  await page.goto("/contacto");
  await expect(map).toHaveAttribute("src", LOCATION.mapEmbed);
  await page.screenshot({ path: info.outputPath("location.png"), fullPage: true });
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login\?next=/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  const passwordInput = page.getByLabel("Contraseña", { exact: true });
  await expect(passwordInput).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Mostrar contraseña" }).press("Enter");
  await expect(passwordInput).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar contraseña" }).press("Enter");
  await expect(passwordInput).toHaveAttribute("type", "password");
  expect((await page.request.get("/api/admin/dashboard")).status()).toBe(401);
  const login = await page.request.post("/api/auth/login", { data: { email, password } });
  expect(login.status()).toBe(200);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Resumen", exact: true })).toBeVisible();
  await expect(page.locator('head link[rel="icon"][href*="favicon.ico"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  expect((await page.request.get("/api/admin/dashboard")).status()).toBe(401);
});

test("home availability handles loading, failure, filters, closures and booking handoff", async ({ page, playwright }, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const staff = await playwright.request.newContext({ baseURL: "http://localhost:3294", storageState: { cookies, origins: [] } });
  const closure = new Date(day + "T00:00:00Z");
  closure.setUTCDate(closure.getUTCDate() + 2);
  const closedDate = closure.toISOString().slice(0, 10);
  const tag = Date.now().toString(36);
  const serviceName = "Servicio agenda " + tag;
  const barberName = "Barbero agenda " + tag;
  let bookingToken: string | undefined;
  try {
    const createService = await staff.post("/api/admin/services", { data: {
      name: serviceName, description: "Servicio de prueba", priceCents: 19500, isActive: true,
    } });
    const createBarber = await staff.post("/api/admin/barbers", { data: {
      name: barberName, specialties: [], isActive: true,
    } });
    expect(createService.status()).toBe(201);
    expect(createBarber.status()).toBe(201);
    const serviceOption = (await createService.json()).item.id;
    const barberOption = (await createBarber.json()).item.id;
    expect((await staff.patch("/api/admin/barbers/" + barberOption + "/schedule", {
      data: { action: "exception", date: day, hours: [{ start: "11:00", end: "12:00" }] },
    })).ok()).toBeTruthy();
    expect((await staff.post("/api/admin/settings/closures", { data: { date: closedDate, reason: "Cierre de prueba" } })).ok()).toBeTruthy();

    let failFirst = true;
    let release: () => void = () => {};
    const delay = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/api/availability/calendar?*", async (route) => {
      if (failFirst && new URL(route.request().url()).searchParams.has("month")) {
        failFirst = false;
        await delay;
        await route.abort();
      } else await route.continue();
    });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const agenda = page.getByRole("region", { name: "Agenda tu cita" });
    await expect(agenda.getByText("Consultando disponibilidad del mes…")).toBeVisible();
    await agenda.screenshot({ path: info.outputPath("loading.png"), timeout: 5000 });
    release();
    await expect(agenda.getByRole("alert")).toContainText("No hay conexión.");
    await agenda.screenshot({ path: info.outputPath("error.png"), timeout: 5000 });
    await agenda.getByRole("button", { name: "Volver a cargar el calendario" }).click();
    await expect(agenda.getByRole("list", { name: "Indicadores del calendario" })).toBeVisible();

    await agenda.getByLabel("Servicio").selectOption(serviceOption);
    await agenda.getByLabel("Barbero").selectOption(barberOption);
    const next = agenda.getByRole("button", { name: "Mes siguiente" });
    const previous = agenda.getByRole("button", { name: "Mes anterior" });
    const businessDay = agenda.getByRole("button", { name: dateName.format(new Date(day + "T00:00:00Z")), exact: true });
    const closedButton = agenda.getByRole("button", { name: dateName.format(closure), exact: true });
    const currentMonth = await agenda.locator(".booking-date-grid p").textContent();
    if (await next.isEnabled()) {
      await next.click();
      await expect(agenda.locator(".booking-date-grid p")).not.toHaveText(currentMonth ?? "");
      if (!(await businessDay.count())) await previous.click();
    }
    await expect(businessDay).toHaveAttribute("data-status", "available");
    await expect(businessDay).toHaveAccessibleDescription("Con horarios disponibles");
    if (await closedButton.count()) {
      await expect(closedButton).toHaveAttribute("data-status", "closed");
      await expect(closedButton).toBeDisabled();
    }
    const following = new Date(new Date(day + "T00:00:00Z").getTime() + 86_400_000);
    const followingButton = agenda.getByRole("button", { name: dateName.format(following), exact: true });
    if (await followingButton.count() && await followingButton.isEnabled()) {
      await businessDay.press("ArrowRight");
      await expect(followingButton).toBeFocused();
    }
    await businessDay.press("Enter");
    await expect(businessDay).toHaveAttribute("aria-pressed", "true");
    await expect(agenda.getByRole("button", { name: "11:00–12:00" })).toBeVisible();
    await expect(agenda.getByRole("button", { name: "12:00–13:00" })).toHaveCount(0);
    await agenda.getByLabel("Barbero").selectOption("");
    await expect(agenda.getByRole("button", { name: "12:00–13:00" })).toBeVisible();
    await agenda.getByLabel("Barbero").selectOption(barberOption);
    await agenda.getByRole("button", { name: "11:00–12:00" }).click();
    await expect(agenda.getByText(serviceName + " con " + barberName)).toBeVisible();
    await agenda.screenshot({ path: info.outputPath("selection.png") });

    const params = new URLSearchParams({ serviceId: serviceOption, barberId: barberOption, date: day });
    const available = async () => (await (await page.request.get("/api/availability/calendar?" + params)).json()).status;
    expect(await available()).toBe("available");
    await agenda.getByRole("link", { name: "Continuar reservación" }).click();
    await expect(page.getByRole("heading", { name: "Tus datos" })).toBeVisible();
    const handedOff = page.url();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Tus datos" })).toBeVisible();
    await expect(page.getByText(new RegExp(serviceName + " con " + barberName))).toBeVisible();
    await page.getByLabel("Nombre completo").fill("Cliente agenda QA");
    await page.getByLabel("Teléfono").fill("5512127171");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByText("11:00–12:00", { exact: true })).toBeVisible();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Confirmar reservación" }).click();
    await expect(page).toHaveURL(/\/reservar\/exito\//);
    bookingToken = new URL(page.url()).pathname.split("/").at(-1);
    expect(await available()).toBe("full");
    const persisted = await staff.get("/api/admin/appointments?search=Cliente%20agenda%20QA");
    expect((await persisted.json()).items).toContainEqual(expect.objectContaining({
      date: day, startTime: "11:00", paymentMethod: "CASH",
      barber: { id: barberOption, name: barberName }, service: { id: serviceOption, name: serviceName },
    }));
    await page.goto(handedOff);
    await expect(page.locator("form").getByRole("alert")).toHaveText("Ese horario ya no está disponible. Elige otro horario.");
    await page.goto("/");
    await agenda.getByLabel("Servicio").selectOption(serviceOption);
    await agenda.getByLabel("Barbero").selectOption(barberOption);
    if (!(await businessDay.count())) await next.click();
    await expect(businessDay).toHaveAttribute("data-status", "full");
    await expect(businessDay).toHaveAccessibleDescription("Sin cupo");
    await expect(businessDay).toBeDisabled();
    await agenda.screenshot({ path: info.outputPath("full-and-closed.png") });
    expect((await page.request.post("/api/appointments/cancel", { data: { token: bookingToken } })).ok()).toBeTruthy();
    bookingToken = undefined;
    expect(await available()).toBe("available");
  } finally {
    if (bookingToken) await page.request.post("/api/appointments/cancel", { data: { token: bookingToken } });
    await staff.delete("/api/admin/settings/closures?date=" + closedDate);
    await staff.dispose();
  }
});

test("the public calendar switches between month, week and day and hands off the chosen barber", async ({ page, playwright }, info) => {
  const staff = await playwright.request.newContext({ baseURL: "http://localhost:3294", storageState: { cookies, origins: [] } });
  try {
    const name = "Barbero calendario " + Date.now().toString(36);
    const extra = await staff.post("/api/admin/barbers", { data: { name, isActive: true, specialties: [] } });
    expect(extra.status()).toBe(201);
    const added = (await extra.json()).item;
    await page.goto("/calendario");
    await expect(page.getByRole("heading", { name: "Encuentra tu próximo horario" })).toBeVisible();
    const region = page.getByRole("region", { name: "Disponibilidad para reservar" });
    await region.getByLabel("Servicio").selectOption(serviceId);
    await expect(region.getByRole("button", { name: "Mes", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(region.locator('[data-status="available"]').first()).toBeVisible();
    await region.getByRole("button", { name: "Semana", exact: true }).click();
    const week = region.getByRole("group", { name: "Calendario semanal" });
    await expect(week).toBeVisible();
    await week.getByRole("button", { name: "Semana siguiente" }).click();
    await expect(week.getByRole("button", { name: "Semana anterior" })).toBeEnabled();
    await week.getByRole("button", { name: "Semana anterior" }).click();
    await region.getByRole("button", { name: "Día", exact: true }).click();
    await region.getByRole("button", { name: "Hoy", exact: true }).click();
    await expect(region.getByRole("group", { name: "Calendario diario" })).toBeVisible();
    await region.getByLabel("Fecha de la cita").fill(day);
    await expect(region.getByRole("button", { name: "11:00–12:00" })).toBeVisible();
    await region.getByRole("button", { name: "11:00–12:00" }).click();
    await region.getByLabel("Barbero para este horario").selectOption(added.id);
    await expect(region.getByText(service + " con " + name)).toBeVisible();
    await expect(region.getByText(/60 min · Pago en efectivo/)).toBeVisible();
    await page.screenshot({ path: info.outputPath("daily-selection.png"), fullPage: true });
    await region.getByRole("link", { name: "Reservar este horario" }).click();
    await expect(page.getByRole("heading", { name: "Tus datos" })).toBeVisible();
    expect(new URL(page.url()).searchParams.get("barbero")).toBe(added.id);
    await page.goto("/calendario?barbero=" + barberId);
    await expect(region.getByRole("combobox", { name: "Barbero", exact: true })).toHaveValue(barberId);
  } finally {
    await staff.dispose();
  }
});

test("guest books, refreshes the receipt, downloads ICS and cancels", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 920 });
  await page.goto("/reservar");
  await page.getByRole("button", { name: new RegExp(service) }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: new RegExp(barber) }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  const initial = await page.getByLabel("Fecha de la cita").inputValue();
  if (initial.slice(0, 7) !== day.slice(0, 7)) await page.getByRole("button", { name: "Mes siguiente" }).click();
  const label = dateName.format(new Date(day + "T00:00:00Z"));
  const dayButton = page.getByRole("button", { name: label, exact: true });
  await expect(dayButton).toBeEnabled();
  await dayButton.focus();
  await dayButton.press("Enter");
  await expect(page.getByLabel("Fecha de la cita")).toHaveValue(day);
  await expect(page.getByRole("button", { name: "11:00–12:00" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("booking-date.png"), fullPage: true });
  await page.getByRole("button", { name: "11:00–12:00" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Nombre completo").fill("Cliente de prueba");
  await page.getByLabel("Teléfono").fill("55 1212 3434");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Método de pago: Efectivo en barbería.")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Confirmar reservación" }).click();
  await expect(page).toHaveURL(/\/reservar\/exito\//);
  await page.reload();
  await expect(page.getByText("Cliente de prueba", { exact: true })).toBeVisible();
  await expect(page.getByText("Confirmada", { exact: true })).toBeVisible();
  await expect(page.getByText(/186\.50 MXN/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("receipt.png") });
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Descargar cita (.ics)" }).click();
  expect((await download).suggestedFilename()).toBe("cita-one-day.ics");
  await page.getByRole("link", { name: "Gestionar cita" }).click();
  await page.getByText("Reprogramar cita", { exact: true }).click();
  await page.getByRole("button", { name: "Buscar horarios" }).click();
  await page.getByRole("button", { name: "12:00–13:00" }).click();
  await page.getByRole("button", { name: "Confirmar nuevo horario" }).click();
  await expect(page.getByText("Tu cita se reprogramó.")).toBeVisible();
  await expect(page.getByText("12:00–13:00", { exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Cancelar cita" }).click();
  await expect(page.getByText("Tu cita se canceló.")).toBeVisible();
});

test("admin creates a walk-in reservation and records cash", async ({ page }) => {
  await adminLogin(page);
  await page.getByLabel("Fecha", { exact: true }).fill(day);
  await page.getByRole("combobox", { name: "Barbero", exact: true }).selectOption({ label: barber });
  const slot = page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "14:00" }) });
  await slot.getByRole("button", { name: "+ Disponible" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Servicio" }).selectOption({ label: service + " · $186.50" });
  await dialog.getByRole("combobox", { name: "Horario" }).selectOption("14:00");
  await dialog.getByLabel("Nombre").fill("Cliente presencial");
  await dialog.getByLabel("Teléfono").fill("5512125566");
  await dialog.getByRole("button", { name: "Confirmar reservación" }).click();
  await expect(page.getByText("Reservación confirmada.")).toBeVisible();
  await page.getByRole("button", { name: /Cliente presencial/ }).click();
  await dialog.getByRole("button", { name: "Reprogramar" }).click();
  await dialog.getByRole("combobox", { name: "Horario" }).selectOption("16:00");
  await dialog.getByRole("button", { name: "Guardar nuevo horario" }).click();
  await expect(page.getByText("Cita reprogramada.", { exact: true })).toBeVisible();
  await expect(slot.getByRole("button", { name: "+ Disponible" })).toBeVisible();
  await page.getByRole("button", { name: /Cliente presencial.*16:00/ }).click();
  page.once("dialog", (prompt) => prompt.accept());
  await dialog.getByRole("button", { name: "Registrar pago en efectivo" }).click();
  await expect(page.getByRole("button", { name: /Cliente presencial.*Pagada/ })).toBeVisible();
});


test("refreshes conflicted hours and preserves guest contact fields", async ({ page }) => {
  await page.goto("/reservar");
  await page.getByRole("button", { name: new RegExp(service) }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: new RegExp(barber) }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Fecha de la cita").fill(day);
  await page.getByRole("button", { name: "17:00–18:00" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Nombre completo").fill("Cliente con conflicto");
  await page.getByLabel("Teléfono").fill("5512128877");
  await page.getByRole("button", { name: "Continuar" }).click();

  const api = page.request;
  await page.context().addCookies(cookies);
  const response = await api.post("/api/admin/appointments", { data: {
    date: day, time: "17:00", requestKey: crypto.randomUUID(),
    barberId, serviceId,
    customer: { fullName: "Cita en conflicto", phone: "5512127788" },
  } });
  expect(response.status()).toBe(201);
  await page.context().clearCookies();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Confirmar reservación" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Ese horario ya no está disponible" })).toBeVisible();
  await expect(page.getByRole("button", { name: "17:00–18:00" })).toHaveCount(0);
  await page.getByRole("button", { name: "18:00–19:00" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByLabel("Nombre completo")).toHaveValue("Cliente con conflicto");
  await expect(page.getByLabel("Teléfono")).toHaveValue("5512128877");
});

test("warns about reservations before blocking a barber's day", async ({ page }) => {
  await page.context().addCookies(cookies);
  const existing = await page.request.post("/api/admin/appointments", { data: {
    date: day, time: "15:00", barberId, serviceId, requestKey: crypto.randomUUID(),
    customer: { fullName: "Cita que debe conservarse", phone: "5512125544" },
  } });
  expect(existing.status()).toBe(201);
  await page.goto("/admin/barberos");
  await page.locator("article").filter({ hasText: barber }).getByRole("button", { name: "Horarios" }).click();
  await page.getByLabel("Primer día").fill(day);
  await page.screenshot({ path: test.info().outputPath("schedule.png"), fullPage: true });
  await page.getByLabel("Todo el día").check();
  await page.getByRole("button", { name: "Bloquear el horario" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Reprograma o cancela" })).toBeVisible();
  await page.getByRole("link", { name: /Abrir cita/ }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});


test("staff changes working hours, blocks a time, and restores public availability", async ({ page }) => {
  await page.context().addCookies(cookies);
  const name = barber + " Horarios";
  const response = await page.request.post("/api/admin/barbers", { data: { name, specialties: [], isActive: true } });
  expect(response.status()).toBe(201);
  const { item } = await response.json();
  async function availability() {
    const result = await page.request.get("/api/availability?" + new URLSearchParams({ barberId: item.id, serviceId, date: day }));
    return (await result.json()).items.map((item: { value: string }) => item.value);
  }
  expect(await availability()).toContain("11:00");
  await page.goto("/admin/barberos");
  await page.locator("article").filter({ has: page.getByRole("heading", { name, exact: true }) }).getByRole("button", { name: "Horarios" }).click();
  const inherit = page.getByRole("checkbox", { name: "Usar horario de la barbería" });
  await inherit.uncheck();
  await page.getByRole("group", { name: "Lunes", exact: true }).getByLabel("Desde").fill("12:00");
  await page.getByRole("button", { name: "Guardar horario", exact: true }).click();
  await expect(page.getByText("Horario semanal guardado.", { exact: true })).toBeVisible();
  expect(await availability()).not.toContain("11:00");
  await inherit.check();
  await page.getByRole("button", { name: "Guardar horario", exact: true }).click();
  await expect.poll(availability).toContain("11:00");

  await page.getByLabel("Primer día").fill(day);
  await page.getByLabel("Hora inicial del bloqueo").fill("13:00");
  await page.getByLabel("Hora final del bloqueo").fill("14:00");
  await page.getByRole("button", { name: "Bloquear el horario" }).click();
  await expect(page.getByText("Bloqueo guardado.", { exact: true })).toBeVisible();
  expect(await availability()).not.toContain("13:00");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Quitar bloqueo" }).click();
  await expect(page.getByText("Bloqueo eliminado.", { exact: true })).toBeVisible();
  expect(await availability()).toContain("13:00");
});

test("staff completes a visit and records payment for a past appointment", async ({ page }) => {
  await page.context().addCookies(cookies);
  const db = new PrismaClient({ datasourceUrl: process.env.BOOKING_TEST_DATABASE_URL });
  const customer = await db.customer.create({ data: { fullName: "Cliente histórico de prueba", phone: "5512125545" } });
  const day = new Date(Date.now() - 48 * 3_600_000).toISOString().slice(0, 10);
  try {
    const item = await db.appointment.create({ data: {
      barberId, serviceId, customerId: customer.id, hourly: false, priceCents: 18650,
      appointmentDate: new Date(day + "T00:00:00Z"), startTime: "11:00", endTime: "12:00",
    } });
    await page.goto("/admin/citas?cita=" + item.id);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Cliente histórico de prueba", exact: true })).toBeVisible();
    page.on("dialog", (prompt) => prompt.accept());
    await dialog.getByRole("button", { name: "Marcar completada" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goto("/admin/citas?cita=" + item.id);
    await expect(dialog.getByText(/Completada/)).toBeVisible();
    await dialog.getByRole("button", { name: "Registrar pago en efectivo" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await db.appointment.findUniqueOrThrow({ where: { id: item.id } })).toMatchObject({ status: "COMPLETED", paymentStatus: "PAID" });
  } finally {
    await db.appointment.deleteMany({ where: { barberId, customerId: customer.id } });
    await db.customer.deleteMany({ where: { id: customer.id, appointments: { none: {} } } });
    await db.$disconnect();
  }
});


test("business settings update public contact details and holiday availability", async ({ page }) => {
  await page.context().addCookies(cookies);
  const previous = (await (await page.request.get("/api/admin/settings")).json()).item;
  const testDay = new Date(day + "T00:00:00Z");
  testDay.setUTCDate(testDay.getUTCDate() + 14);
  const closedDate = testDay.toISOString().slice(0, 10);
  const closures = "/api/admin/settings/closures";
  async function availability() {
    const response = await page.request.get("/api/availability?" + new URLSearchParams({ date: closedDate, barberId, serviceId }));
    return (await response.json()).items.map((item: { value: string }) => item.value);
  }
  try {
    await page.goto("/admin/ajustes");
    await page.getByLabel("Nombre de la barbería").fill("ONE DAY · Prueba de contacto");
    await page.getByLabel("Número de WhatsApp").fill("55 1212 6333");
    await page.getByLabel("Dirección").fill("Dirección de prueba 10");
    await page.getByRole("group", { name: "Lunes", exact: true }).getByLabel("Hasta").fill("21:00");
    await page.getByRole("button", { name: "Guardar ajustes" }).click();
    await expect(page.getByText("Ajustes guardados.", { exact: true })).toBeVisible();
    expect(await availability()).toContain("20:00");
    await page.goto("/contacto");
    await expect(page.getByText(/Dirección de prueba 10/).first()).toBeVisible();
    const whatsapp = page.locator('a[href="https://wa.me/525512126333"]');
    await expect(whatsapp.first()).toBeVisible();

    await page.goto("/admin/ajustes");
    await page.getByLabel("Fecha de cierre").fill(closedDate);
    await page.getByLabel("Motivo del cierre").fill("Festivo de prueba");
    await page.getByRole("button", { name: "Cerrar fecha" }).click();
    await expect(page.getByText("Fecha cerrada.", { exact: true })).toBeVisible();
    expect(await availability()).toEqual([]);
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Reabrir fecha" }).click();
    await expect(page.getByText("Fecha reabierta.", { exact: true })).toBeVisible();
    expect(await availability()).toContain("20:00");
  } finally {
    await page.request.delete(closures + "?date=" + closedDate);
    await page.request.patch("/api/admin/settings", { data: previous });
  }
});

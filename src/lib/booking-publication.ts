export function isDemoEnvironment() {
  try {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (process.env.ONE_DAY_DEMO !== "1" || process.env.VERCEL_ENV === "production" ||
        !["postgresql:", "postgres:"].includes(url.protocol)) return false;
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && /^\/[\w]+_(demo|qa)$/.test(url.pathname);
    const staging = /^\/[\w]+_demo$/.test(url.pathname) && process.env.ONE_DAY_DEMO_DATABASE === url.host + url.pathname &&
      ["require", "verify-full"].includes(url.searchParams.get("sslmode") ?? "");
    return local || staging;
  } catch {
    return false;
  }
}

export function onlineBookingOpen(settings: { onlineBookingEnabled: boolean; bookingReviewRequired: boolean }) {
  return settings.onlineBookingEnabled && (!settings.bookingReviewRequired || isDemoEnvironment());
}

export function acceptsService(barber: { serviceIds?: string[] | null }, serviceId: string) {
  return barber.serviceIds == null || barber.serviceIds.includes(serviceId);
}

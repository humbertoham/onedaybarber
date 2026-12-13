import { admin } from "@/app/api/admin/_utils";
import { getSettings, settingsSchema, updateSettings } from "@/lib/barbershop";
import { json } from "@/lib/barbershop-api";
import { isDemoEnvironment } from "@/lib/booking-publication";

export const GET = admin(async () => json({ item: { ...await getSettings(), demoEnvironment: isDemoEnvironment() } }));
export const PATCH = admin(async (req) => json({ item: {
  ...await updateSettings(settingsSchema.parse(await req.json())), demoEnvironment: isDemoEnvironment(),
} }));

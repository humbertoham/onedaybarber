import { admin } from "@/app/api/admin/_utils";
import { createManagementLink } from "@/lib/appointment-cancellation";
import { json } from "@/lib/barbershop-api";
import { idSchema } from "@/lib/scheduling";

export const POST = admin(async (req, _actor, { params }: { params: Promise<{ id: string }> }) => {
  const path = await createManagementLink(idSchema.parse((await params).id));
  return json({ url: new URL(path, process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin).href });
});

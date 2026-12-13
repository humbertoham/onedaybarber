import { admin } from "@/app/api/admin/_utils";
import { json } from "@/lib/barbershop-api";
import { getHaircuts, haircutInclude, haircutProfile } from "@/lib/catalog";
import { haircutInput } from "@/lib/haircut-input";
import { prisma } from "@/lib/prisma";

export const GET = admin(async () => json({ items: await getHaircuts() }));

export const POST = admin(async (req) => {
  const { serviceId, ...data } = haircutInput.omit({ approveDemo: true }).parse(await req.json());
  const item = await prisma.haircutStyle.create({
    data: { ...data, service: serviceId ? { connect: { id: serviceId } } : undefined }, include: haircutInclude,
  });
  return json({ item: haircutProfile(item) }, 201);
});

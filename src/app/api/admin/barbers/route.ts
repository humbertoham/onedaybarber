import { admin } from "@/app/api/admin/_utils";
import { barberMutationSchema } from "@/lib/barbershop";
import { barberProfile, barberSelect, getBarbers } from "@/lib/catalog";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";

export const GET = admin(async () => json({ items: await getBarbers() }));

export const POST = admin(async (req) => {
  const { serviceIds, ...data } = barberMutationSchema.omit({ approveDemo: true }).parse(await req.json());
  return json({ item: barberProfile(await prisma.barber.create({
    data: { ...data, restrictServices: Array.isArray(serviceIds), services: { connect: (serviceIds ?? []).map((id) => ({ id })) } },
    select: barberSelect,
  })) }, 201);
});

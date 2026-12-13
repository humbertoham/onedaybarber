import { admin } from "@/app/api/admin/_utils";
import { getServices, serviceProfile } from "@/lib/catalog";
import { serviceMutationSchema } from "@/lib/barbershop";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";

export const GET = admin(async () => json({ items: await getServices() }));

export const POST = admin(async (req) => {
  const data = serviceMutationSchema.omit({ approveDemo: true }).parse(await req.json());
  return json({ item: serviceProfile(await prisma.service.create({ data })) }, 201);
});

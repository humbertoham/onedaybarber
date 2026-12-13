import { admin } from "@/app/api/admin/_utils";
import { adminAppointment, appointmentFilters, bookingSchema, createAppointment, listAppointments } from "@/lib/barbershop";
import { json } from "@/lib/barbershop-api";

export const GET = admin(async (req) =>
  json(await listAppointments(appointmentFilters.parse(Object.fromEntries(req.nextUrl.searchParams)))),
);

export const POST = admin(async (req, actor) => {
  const result = await createAppointment(bookingSchema.parse(await req.json()), actor);
  return json({
    item: adminAppointment(result.row), cancellationUrl: "/cancelar/" + result.token,
  }, result.replayed ? 200 : 201);
});

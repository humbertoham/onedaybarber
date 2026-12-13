import { appointmentCalendar } from "@/lib/appointment-cancellation";
import { barbershopErrorResponse } from "@/lib/barbershop-api";
import { getPublicContact } from "@/lib/public-contact";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const [{ token }, { name, address }] = await Promise.all([params, getPublicContact()]);
    return new Response(await appointmentCalendar(token, name, address), { headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cita-one-day.ics"',
      "Cache-Control": "no-store",
    } });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

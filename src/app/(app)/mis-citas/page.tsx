import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FiCalendar } from "react-icons/fi";
import { getAuth } from "@/lib/auth";
import { getCustomerAppointmentsForUser } from "@/lib/customer-account";
import CustomerAppointmentsClient, {
  type CustomerAppointmentItem,
} from "@/components/account/CustomerAppointmentsClient";
import Container from "@/components/ui/Container";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mis citas | ONE DAY Barbería",
  description: "Revisa tus citas, pagos y cancelaciones en ONE DAY Barbería.",
};

export default async function MisCitasPage() {
  const auth = await getAuth();
  if (!auth?.sub) redirect("/login?next=/mis-citas");

  const { account, appointments } = await getCustomerAppointmentsForUser(auth.sub);
  if (!account?.isActive) redirect("/login?next=/mis-citas");

  const items: CustomerAppointmentItem[] = appointments.map((appointment) => ({
    id: appointment.id,
    appointmentDate: appointment.appointmentDate.toISOString().slice(0, 10),
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    status: appointment.status,
    paymentMethod: appointment.paymentMethod,
    paymentStatus: appointment.paymentStatus,
    notes: appointment.notes,
    cancellationDeadlineAt: appointment.cancellationDeadlineAt?.toISOString() ?? null,
    hasCancellationToken: appointment.hasCancellationToken,
    service: {
      id: appointment.service.id,
      name: appointment.service.name,
      durationMinutes: appointment.service.durationMinutes,
      priceCents: appointment.service.priceCents,
    },
    barber: {
      id: appointment.barber.id,
      name: appointment.barber.name,
    },
    customer: {
      fullName: appointment.customer.fullName,
      phone: appointment.customer.phone,
      email: appointment.customer.email,
    },
    penalties: appointment.penalties.map((penalty) => ({
      id: penalty.id,
      status: penalty.status,
      amountCents: penalty.amountCents,
    })),
  }));

  return (
    <section className="section surface-cream">
      <Container>
        <div className="mx-auto max-w-5xl">
          <span className="kicker">
            <FiCalendar aria-hidden /> Mi historial
          </span>
          <div className="mt-4 max-w-3xl">
            <h1 className="font-display text-4xl font-bold tracking-tight text-neutral-950 md:text-5xl">
              Mis citas en ONE DAY
            </h1>
            <p className="mt-3 text-base leading-7 text-neutral-600">
              Aqui puedes revisar tus proximas visitas, el estado de pago y
              solicitar tu link seguro de cancelacion cuando todavia estes a
              tiempo.
            </p>
          </div>

          <div className="mt-8">
            <CustomerAppointmentsClient appointments={items} />
          </div>
        </div>
      </Container>
    </section>
  );
}

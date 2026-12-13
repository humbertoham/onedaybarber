import AdminAppointmentsClient from "@/components/admin/AdminAppointmentsClient";
import AdminHeader from "@/components/admin/AdminHeader";
import { idSchema } from "@/lib/scheduling";

export default async function Page({ searchParams }: { searchParams: Promise<{ cita?: string }> }) {
  const id = idSchema.safeParse((await searchParams).cita);
  return <><AdminHeader title="Reservaciones" /><AdminAppointmentsClient initialId={id.success ? id.data : undefined} /></>;
}

import AdminAppointmentsClient from "@/components/admin/AdminAppointmentsClient";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminPageFrame from "@/components/admin/AdminPageFrame";

export default function AdminCitasPage() {
  return (
    <AdminPageFrame>
      <AdminHeader
        title="Citas"
        description="Revisa, filtra, crea y cambia el estado de las citas reales de la barbería."
      />
      <AdminAppointmentsClient />
      {/* TODO Phase 6: add automated reminders only if the business approves
          a provider, plus DB-level overlap protection. */}
    </AdminPageFrame>
  );
}

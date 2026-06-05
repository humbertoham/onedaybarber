import AdminCalendarClient from "@/components/admin/AdminCalendarClient";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminPageFrame from "@/components/admin/AdminPageFrame";

export default function AdminCalendarioPage() {
  return (
    <AdminPageFrame>
      <AdminHeader
        title="Calendario semanal"
        description="Revisa la semana por dia, filtra por barbero y bloquea horarios para clientes presenciales."
      />
      <AdminCalendarClient />
    </AdminPageFrame>
  );
}

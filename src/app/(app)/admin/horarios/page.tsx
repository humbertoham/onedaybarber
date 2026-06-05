import AdminBlockedSlotsClient from "@/components/admin/AdminBlockedSlotsClient";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminPageFrame from "@/components/admin/AdminPageFrame";

export default function AdminHorariosPage() {
  return (
    <AdminPageFrame>
      <AdminHeader
        title="Horarios"
        description="Administra el horario base y bloquea espacios reales cuando llega un cliente sin cita o un barbero no esta disponible."
      />

      <AdminBlockedSlotsClient />
    </AdminPageFrame>
  );
}

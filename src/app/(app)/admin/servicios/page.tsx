import AdminHeader from "@/components/admin/AdminHeader";
import AdminPageFrame from "@/components/admin/AdminPageFrame";
import AdminServicesClient from "@/components/admin/AdminServicesClient";

export default function AdminServiciosPage() {
  return (
    <AdminPageFrame>
      <AdminHeader
        title="Servicios"
        description="Administra servicios reales, precios, duracion y disponibilidad para el flujo de reservas."
      />

      <AdminServicesClient />
    </AdminPageFrame>
  );
}

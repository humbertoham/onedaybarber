import AdminBarbersClient from "@/components/admin/AdminBarbersClient";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminPageFrame from "@/components/admin/AdminPageFrame";

export default function AdminBarberosPage() {
  return (
    <AdminPageFrame>
      <AdminHeader
        title="Barberos"
        description="Administra equipo real, especialidades, biografia y estado activo para reservas."
      />

      <AdminBarbersClient />
    </AdminPageFrame>
  );
}

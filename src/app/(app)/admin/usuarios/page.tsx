import AdminHeader from "@/components/admin/AdminHeader";
import AdminPageFrame from "@/components/admin/AdminPageFrame";
import AdminUsersClient from "@/components/admin/AdminUsersClient";

export default function AdminUsuariosPage() {
  return (
    <AdminPageFrame>
      <AdminHeader
        title="Usuarios"
        description="Revisa cuentas, roles y estado de acceso. Los cambios sensibles deben quedar reservados a SUPER_ADMIN."
      />
      <AdminUsersClient />
    </AdminPageFrame>
  );
}

import AdminHeader from "@/components/admin/AdminHeader";
import AdminPageFrame from "@/components/admin/AdminPageFrame";
import AdminPenaltiesClient from "@/components/admin/AdminPenaltiesClient";

export default function AdminClientesPage() {
  return (
    <AdminPageFrame>
      <AdminHeader
        title="Clientes"
        description="Revisa penalizaciones por no-show, bloqueos temporales y cuotas pendientes de $100 MXN."
      />

      <AdminPenaltiesClient />
    </AdminPageFrame>
  );
}

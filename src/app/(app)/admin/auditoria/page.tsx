import AdminAuditClient from "@/components/admin/AdminAuditClient";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminPageFrame from "@/components/admin/AdminPageFrame";

export default function AdminAuditoriaPage() {
  return (
    <AdminPageFrame>
      <AdminHeader
        title="Auditoria"
        description="Eventos administrativos recientes para dar seguimiento a cambios importantes."
      />
      <AdminAuditClient />
    </AdminPageFrame>
  );
}

import AdminDashboardClient from "@/components/admin/AdminDashboardClient";
import AdminPageFrame from "@/components/admin/AdminPageFrame";

export default function AdminPage() {
  return (
    <AdminPageFrame>
      <AdminDashboardClient />
      {/* TODO Phase 6: add advanced analytics, automated reminders only if approved,
          and stronger DB-level scheduling constraints. */}
    </AdminPageFrame>
  );
}

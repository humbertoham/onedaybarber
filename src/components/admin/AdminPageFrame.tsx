import type { ReactNode } from "react";
import AdminSidebar from "./AdminSidebar";

export function AdminPageFrame({ children }: { children: ReactNode }) {
  return (
    <section className="admin-shell relative min-h-[calc(100dvh-5rem)] py-6 lg:py-10">
      <div className="container-app grid gap-6 lg:grid-cols-[18rem_1fr] lg:gap-8">
        <AdminSidebar />
        <div className="min-w-0 space-y-6 lg:space-y-8">{children}</div>
      </div>
    </section>
  );
}

export default AdminPageFrame;

import type { ReactNode } from "react";
import BrandLink from "@/components/layout/BrandLink";
import AdminSidebar, { AdminSignOut } from "./AdminSidebar";

export default function AdminPageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="admin-shell">
      <a href="#admin-content" className="skip-link btn-primary">Ir al contenido</a>
      <div className="border-b border-border bg-white">
        <div className="container-app flex min-h-16 items-center justify-between gap-3">
          <BrandLink href="/admin" />
          <AdminSignOut />
        </div>
      </div>
      <div className="container-app grid gap-5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-9">
        <AdminSidebar />
        <main id="admin-content" tabIndex={-1} className="min-w-0 space-y-6 pb-12 lg:pt-8">{children}</main>
      </div>
    </div>
  );
}

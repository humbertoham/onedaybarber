import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAuth } from "@/lib/auth";
import { privateRobots } from "@/lib/site";
import AdminPageFrame from "@/components/admin/AdminPageFrame";

export const metadata = { robots: privateRobots };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await getAuth();
  if (!auth?.sub) redirect("/admin/login?next=/admin");

  return <AdminPageFrame>{children}</AdminPageFrame>;
}

import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdminRole } from "@/lib/roles";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await getAuth();
  if (!auth?.sub) {
    redirect("/login?next=/admin");
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.sub },
    select: { role: true, isActive: true },
  });

  if (!user?.isActive || !isAdminRole(user.role)) {
    redirect("/no-autorizado");
  }

  return children;
}

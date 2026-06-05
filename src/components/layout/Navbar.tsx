import { getAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import NavbarClient from "@/components/layout/NavbarClient";

export async function Navbar() {
  const auth = await getAuth();
  const user = auth?.sub
      ? await prisma.user.findUnique({
        where: { id: auth.sub },
        select: { name: true, role: true, isActive: true },
      })
    : null;

  return (
    <NavbarClient
      user={
        user?.isActive
          ? {
              name: user.name,
              role: user.role,
            }
          : null
      }
    />
  );
}

export default Navbar;

import { privateRobots } from "@/lib/site";
import AuthShell from "@/components/ui/AuthShell";
import AdminLoginForm from "@/components/admin/AdminLoginForm";

export const metadata = { title: "Acceso del equipo", robots: privateRobots };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell title="Acceso del equipo" description="Inicia sesión con la cuenta de la barbería.">
      <AdminLoginForm next={typeof next === "string" ? next : undefined} />
    </AuthShell>
  );
}

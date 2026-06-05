import Link from "next/link";
import { redirect } from "next/navigation";
import { FiCalendar, FiLock, FiScissors, FiUser } from "react-icons/fi";
import { getAuth } from "@/lib/auth";
import { getCustomerAccountUser } from "@/lib/customer-account";
import { isAdminRole } from "@/lib/roles";
import LogoutButton from "@/components/account/LogoutButton";
import Container from "@/components/ui/Container";

export const dynamic = "force-dynamic";

export default async function CuentaPage() {
  const auth = await getAuth();
  if (!auth?.sub) redirect("/login?next=/cuenta");

  const account = await getCustomerAccountUser(auth.sub);
  if (!account?.isActive) redirect("/login?next=/cuenta");

  const isAdmin = isAdminRole(account.role);

  return (
    <section className="section surface-cream">
      <Container>
        <div className="mx-auto max-w-4xl">
          <span className="kicker">
            <FiUser aria-hidden /> Mi cuenta
          </span>
          <div className="mt-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-[0_25px_70px_-40px_rgba(23,23,23,0.45)] md:p-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-dark">
                  {isAdmin ? "Cuenta del equipo ONE DAY" : "Cuenta de cliente"}
                </p>
                <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-neutral-950 md:text-4xl">
                  {account.name}
                </h1>
                <dl className="mt-5 grid gap-3 text-sm text-neutral-700">
                  <AccountRow label="Correo" value={account.email} />
                  <AccountRow label="Telefono" value={account.phone ?? "Sin telefono guardado"} />
                  <AccountRow
                    label="Perfil de citas"
                    value={account.customerId ? "Conectado" : "Pendiente de enlazar"}
                  />
                </dl>
              </div>
              <LogoutButton className="btn-outline rounded-full px-5" />
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <AccountAction
              href="/mis-citas"
              icon={<FiCalendar aria-hidden />}
              title="Mis citas"
              description="Revisa proximas citas, historial y links de cancelacion."
            />
            <AccountAction
              href="/reservar"
              icon={<FiScissors aria-hidden />}
              title="Reservar cita"
              description="Agenda mas rapido usando los datos de tu cuenta."
            />
            <AccountAction
              href="/forgot-password"
              icon={<FiLock aria-hidden />}
              title="Cambiar contrasena"
              description="Usa recuperacion de contrasena mientras llega el flujo interno."
            />
          </div>

          {isAdmin && (
            <div className="mt-6 rounded-2xl border border-brand/20 bg-white p-4 text-sm leading-6 text-neutral-700">
              Tu cuenta tambien tiene acceso operativo. El panel admin esta
              separado de esta vista de cliente.
              <Link href="/admin" className="ml-2 font-bold text-brand-dark underline underline-offset-4">
                Ir al panel
              </Link>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}

function AccountRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-b border-stone-100 pb-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <dt className="text-xs font-bold uppercase tracking-wide text-neutral-500">{label}</dt>
      <dd className="font-semibold text-neutral-950">{value}</dd>
    </div>
  );
}

function AccountAction({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-3xl border border-stone-200 bg-white p-5 shadow-[0_20px_50px_-35px_rgba(23,23,23,0.35)] transition hover:-translate-y-0.5 hover:border-brand"
    >
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-neutral-950 text-white transition group-hover:bg-brand group-hover:text-black">
        {icon}
      </span>
      <h2 className="mt-4 font-display text-xl font-bold text-neutral-950">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-neutral-600">{description}</p>
    </Link>
  );
}

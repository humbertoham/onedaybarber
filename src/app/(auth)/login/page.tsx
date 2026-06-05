"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FiAlertCircle, FiEye, FiEyeOff, FiLock, FiMail } from "react-icons/fi";
import { getPostLoginRedirect, sanitizeNextPath } from "@/lib/auth-redirect";
import { useSession } from "@/lib/useSession";
import AuthShell from "@/components/ui/AuthShell";

export const dynamic = "force-dynamic";

function LoginInner() {
  const router = useRouter();
  const search = useSearchParams();
  const next = sanitizeNextPath(search.get("next"));
  const created = search.get("created") === "1";
  const isAdminAccess = next?.startsWith("/admin") ?? false;
  const { refresh } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), password, remember }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 401 || data?.error === "INVALID_CREDENTIALS") {
          throw new Error("Correo o contrasena incorrectos.");
        }
        if (res.status === 400 || data?.error === "INVALID") {
          throw new Error("Datos invalidos. Revisa el formulario.");
        }
        throw new Error("No se pudo iniciar sesion. Intentalo de nuevo.");
      }

      const payload = (await res.json().catch(() => null)) as {
        user?: { role?: string };
      } | null;
      const target = getPostLoginRedirect(payload?.user?.role, next);
      await refresh();
      router.replace(target);
      router.refresh();
    } catch (err: any) {
      setErrorMsg(err?.message ?? "Ocurrio un error al iniciar sesion.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      kicker={isAdminAccess ? "Acceso del equipo ONE DAY" : "Iniciar sesion"}
      title={isAdminAccess ? "Panel interno" : "Bienvenido de vuelta a ONE DAY"}
      description={
        isAdminAccess ? (
          "Ingresa con tu cuenta autorizada. El panel solo esta disponible para ADMIN o SUPER_ADMIN."
        ) : (
          <>
            No tienes cuenta?{" "}
            <Link
              href="/register"
              className="font-bold text-brand-dark underline underline-offset-4"
            >
              Crear cuenta
            </Link>
          </>
        )
      }
      footer={
        <>
          Al continuar, aceptas nuestros{" "}
          <Link href="/terminos" className="font-bold text-brand-dark hover:underline">
            Terminos
          </Link>{" "}
          y{" "}
          <Link href="/privacidad" className="font-bold text-brand-dark hover:underline">
            Privacidad
          </Link>
          .
        </>
      }
    >
      {created && (
        <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">
          Tu cuenta fue creada. Ahora puedes iniciar sesion.
        </div>
      )}

      {errorMsg && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-bold text-red-700">
          <FiAlertCircle aria-hidden className="mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500"
          >
            Correo electronico
          </label>
          <div className="relative mt-1.5">
            <FiMail
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
            />
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="tu@correo.com"
              className="input h-11 pl-10"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500"
          >
            Contrasena
          </label>
          <div className="relative mt-1.5">
            <FiLock
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
            />
            <input
              id="password"
              type={showPwd ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="input h-11 pl-10 pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
              aria-label={showPwd ? "Ocultar contrasena" : "Mostrar contrasena"}
            >
              {showPwd ? <FiEyeOff aria-hidden /> : <FiEye aria-hidden />}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="inline-flex items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-stone-300 accent-[var(--color-brand)]"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            Recordarme
          </label>
          <Link
            href="/forgot-password"
            className="text-sm font-bold text-brand-dark hover:underline"
          >
            Olvidaste tu contrasena?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full rounded-full"
        >
          {loading ? "Entrando..." : "Entrar"}
        </button>

        {!isAdminAccess && (
          <Link href="/register" className="btn-outline w-full rounded-full">
            Crear cuenta
          </Link>
        )}
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-neutral-500">Cargando...</div>}>
      <LoginInner />
    </Suspense>
  );
}

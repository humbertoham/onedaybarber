"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { FiAlertCircle, FiCheckCircle, FiEye, FiEyeOff, FiLock } from "react-icons/fi";
import AuthShell from "@/components/ui/AuthShell";

export default function ResetPasswordClient() {
  const search = useSearchParams();
  const router = useRouter();
  const token = search.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!token) {
      setError("Token inválido o expirado.");
      return;
    }
    if (password.length < 10) {
      setError("La contraseña debe tener al menos 10 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: unknown;
        } | null;
        throw new Error(
          typeof body?.message === "string"
            ? body.message
            : "El enlace es inválido o expiró."
        );
      }

      setDone(true);
      setTimeout(() => router.replace("/login"), 2500);
    } catch (err: any) {
      setError(err?.message ?? "No se pudo cambiar la contraseña.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      kicker="Restablecer contraseña"
      title="Crea una nueva contraseña"
      description="Mínimo 10 caracteres, con letras y números."
      footer={
        <Link href="/login" className="font-bold text-brand-dark hover:underline">
          Volver al login
        </Link>
      }
    >
      {done ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white">
              <FiCheckCircle aria-hidden />
            </span>
            <p className="font-bold">Contraseña actualizada correctamente.</p>
          </div>
          <p className="mt-3 text-emerald-900/80">
            Te llevaremos al login en unos segundos.
          </p>
          <Link href="/login" className="btn-primary mt-5 w-full rounded-full">
            Ir al login ahora
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-bold text-red-700">
              <FiAlertCircle aria-hidden className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <label className="grid gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
              Nueva contraseña
            </span>
            <div className="relative">
              <FiLock
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                type={showPwd ? "text" : "password"}
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input h-11 pl-10 pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
                aria-label={showPwd ? "Ocultar contraseña" : "Mostrar contraseña"}
              >
                {showPwd ? <FiEyeOff aria-hidden /> : <FiEye aria-hidden />}
              </button>
            </div>
          </label>

          <label className="grid gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
              Confirmar contraseña
            </span>
            <div className="relative">
              <FiLock
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                type={showPwd ? "text" : "password"}
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="input h-11 pl-10"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full rounded-full"
          >
            {loading ? "Guardando…" : "Cambiar contraseña"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

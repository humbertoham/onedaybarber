"use client";

import { useState } from "react";
import Link from "next/link";
import { FiAlertCircle, FiArrowLeft, FiCheckCircle, FiMail } from "react-icons/fi";
import AuthShell from "@/components/ui/AuthShell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      if (!res.ok) {
        throw new Error("No se pudo enviar el correo. Intenta de nuevo.");
      }

      setSent(true);
    } catch (err: any) {
      setError(err?.message ?? "Ocurrió un error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      kicker="Recuperar acceso"
      title="¿Olvidaste tu contraseña?"
      description="Te enviaremos las instrucciones para restablecerla por correo."
      footer={
        <Link href="/login" className="inline-flex items-center gap-1.5 font-bold text-brand-dark hover:underline">
          <FiArrowLeft aria-hidden /> Volver a iniciar sesión
        </Link>
      }
    >
      {sent ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white">
              <FiCheckCircle aria-hidden />
            </span>
            <p className="font-bold">Si el correo existe, te enviamos las instrucciones.</p>
          </div>
          <Link
            href="/login"
            className="btn-outline mt-5 w-full rounded-full"
          >
            Volver al login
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
              Correo electrónico
            </span>
            <div className="relative">
              <FiMail
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input h-11 pl-10"
                autoComplete="email"
                placeholder="tu@correo.com"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full rounded-full"
          >
            {loading ? "Enviando…" : "Enviar instrucciones"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

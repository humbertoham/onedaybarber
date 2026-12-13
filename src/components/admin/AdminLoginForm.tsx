"use client";

import { useRef, useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { sendJson } from "@/lib/client-api";

export default function AdminLoginForm({ next }: { next?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const submitting = useRef(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      await sendJson("/api/auth/login", "POST", { email: data.get("email"), password: data.get("password") });
      const target = next && /^\/admin(?:\/|$)/.test(next) ? new URL(next, window.location.origin) : null;
      const allowed = target?.origin === window.location.origin &&
        /^\/admin(?:\/|$)/.test(target.pathname) && !/^\/admin\/login\/?$/.test(target.pathname);
      window.location.assign(allowed && target ? target.href : "/admin");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo iniciar sesión.");
      submitting.current = false;
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="space-y-5" aria-busy={busy}>
    {error && <p role="alert" className="bg-danger-soft p-3 text-sm text-danger">{error}</p>}
    <label className="block text-sm font-semibold">Correo electrónico
      <input name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
        className="input mt-2" maxLength={254} required />
    </label>
    <div>
      <label htmlFor="admin-password" className="block text-sm font-semibold">Contraseña</label>
      <div className="relative mt-2">
        <input id="admin-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password"
          className="input pr-12" minLength={8} maxLength={72} required />
        <button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"} aria-controls="admin-password"
          onClick={() => setVisible((current) => !current)}
          className="btn-ghost absolute top-0 right-0 w-11 px-0 text-muted">
          {visible ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
        </button>
      </div>
    </div>
    <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
  </form>;
}

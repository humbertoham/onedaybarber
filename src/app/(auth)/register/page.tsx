"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FiAlertCircle,
  FiCheck,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiPhone,
  FiUser,
} from "react-icons/fi";
import { useSession } from "@/lib/useSession";
import AuthShell from "@/components/ui/AuthShell";

function FieldLabel({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
        {label}
      </span>
      {children}
    </label>
  );
}

function passwordLooksStrong(value: string) {
  return (
    value.length >= 10 &&
    /[A-Za-z]/.test(value) &&
    /[0-9]/.test(value) &&
    !/\s/.test(value)
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useSession();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (name.trim().length < 2) {
      setErrorMsg("Escribe tu nombre completo.");
      return;
    }
    if (phone.replace(/\D+/g, "").length < 10) {
      setErrorMsg("Ingresa un telefono valido.");
      return;
    }
    if (!passwordLooksStrong(password)) {
      setErrorMsg("La contrasena debe tener al menos 10 caracteres, letras y numeros.");
      return;
    }
    if (password !== confirmPwd) {
      setErrorMsg("Las contrasenas no coinciden.");
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg("Debes aceptar terminos y privacidad para crear tu cuenta.");
      return;
    }

    setLoading(true);
    try {
      const regRes = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name,
          phone,
          email,
          password,
          confirmPassword: confirmPwd,
          acceptedTerms,
        }),
      });

      if (!regRes.ok) {
        const err = await regRes.json().catch(() => ({}));
        if (regRes.status === 409 || err?.error === "EMAIL_IN_USE") {
          throw new Error("Este correo ya esta registrado.");
        }
        if (err?.error === "TERMS_NOT_ACCEPTED") {
          throw new Error("Debes aceptar terminos y privacidad.");
        }
        if (String(err?.error ?? "").startsWith("PASSWORD_")) {
          throw new Error(err?.message ?? "Elige una contrasena mas segura.");
        }
        throw new Error("No se pudo crear la cuenta. Revisa tus datos.");
      }

      const logRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      if (!logRes.ok) {
        router.replace("/login?created=1");
        return;
      }

      await refresh();
      router.replace("/cuenta");
      router.refresh();
    } catch (err: any) {
      setErrorMsg(err?.message ?? "Ocurrio un error al crear la cuenta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      kicker="Cuenta de cliente"
      size="lg"
      title="Crea tu cuenta y agenda mas rapido"
      description={
        <>
          Guarda tus citas, revisa tus reservas y administra cancelaciones con
          anticipacion. Ya tienes cuenta?{" "}
          <Link href="/login" className="font-bold text-brand-dark underline underline-offset-4">
            Inicia sesion
          </Link>
        </>
      }
      footer={
        <>
          El registro publico siempre crea cuentas de cliente. El acceso admin
          se gestiona por separado desde el panel de ONE DAY.
        </>
      }
    >
      {errorMsg && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-bold text-red-700">
          <FiAlertCircle aria-hidden className="mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldLabel label="Nombre completo">
            <div className="relative">
              <FiUser
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input h-11 pl-10"
                placeholder="Tu nombre"
                autoComplete="name"
              />
            </div>
          </FieldLabel>

          <FieldLabel label="Telefono">
            <div className="relative">
              <FiPhone
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                type="tel"
                inputMode="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input h-11 pl-10"
                placeholder="10 digitos"
                autoComplete="tel"
              />
            </div>
          </FieldLabel>

          <FieldLabel label="Correo electronico">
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
                placeholder="tu@correo.com"
                autoComplete="email"
              />
            </div>
          </FieldLabel>

          <FieldLabel label="Contrasena">
            <div className="relative">
              <FiLock
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                type={showPwd ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input h-11 pl-10 pr-12"
                autoComplete="new-password"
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
          </FieldLabel>

          <FieldLabel label="Confirmar contrasena">
            <div className="relative">
              <FiLock
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                type={showConfirmPwd ? "text" : "password"}
                required
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                className="input h-11 pl-10 pr-12"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPwd((v) => !v)}
                className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
                aria-label={showConfirmPwd ? "Ocultar contrasena" : "Mostrar contrasena"}
              >
                {showConfirmPwd ? <FiEyeOff aria-hidden /> : <FiEye aria-hidden />}
              </button>
            </div>
          </FieldLabel>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-cream/50 p-4">
          <label className="flex gap-3 text-sm leading-6 text-neutral-700">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(event) => setAcceptedTerms(event.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-brand)]"
            />
            <span>
              Acepto los{" "}
              <Link href="/terminos" className="font-bold text-brand-dark underline underline-offset-4">
                terminos
              </Link>{" "}
              y el aviso de{" "}
              <Link href="/privacidad" className="font-bold text-brand-dark underline underline-offset-4">
                privacidad
              </Link>
              .
            </span>
          </label>
        </div>

        <div className="flex items-start gap-2 rounded-2xl border border-brand/20 bg-brand-soft/40 p-3 text-xs leading-5 text-neutral-600">
          <FiCheck className="mt-0.5 shrink-0 text-brand-dark" aria-hidden />
          <p>
            Tu cuenta te ayuda a guardar citas. Tambien puedes reservar como
            invitado si lo prefieres.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary mt-2 w-full rounded-full"
        >
          {loading ? "Creando..." : "Crear cuenta"}
        </button>

        <Link href="/login" className="btn-outline w-full rounded-full">
          Ya tengo cuenta
        </Link>
      </form>
    </AuthShell>
  );
}

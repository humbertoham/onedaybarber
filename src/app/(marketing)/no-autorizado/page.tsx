import Link from "next/link";
import type { Metadata } from "next";
import { FiArrowRight, FiLock, FiShield } from "react-icons/fi";
import Container from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "Acceso no autorizado | ONE DAY Barbería",
  description: "Esta area es solo para el equipo autorizado de ONE DAY Barbería.",
};

export default function NoAutorizadoPage() {
  return (
    <section className="section surface-cream relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-[-10%] h-[28rem] w-[28rem] rounded-full bg-brand/10 blur-[140px]"
      />
      <Container className="relative">
        <div className="mx-auto max-w-2xl rounded-3xl border border-stone-200/80 bg-gradient-to-br from-cream/40 via-white to-white p-8 text-center shadow-[0_30px_70px_-40px_rgba(23,23,23,0.45)] sm:p-10">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-neutral-900 to-neutral-700 text-brand-light shadow-[0_18px_36px_-18px_rgba(0,0,0,0.6)]">
            <FiLock className="h-7 w-7" aria-hidden />
          </div>
          <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.22em] text-brand-dark">
            Acceso interno
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl">
            No tienes acceso a esta seccion
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-neutral-600 sm:text-base">
            El panel administrativo es solo para personal autorizado de ONE DAY.
            Si trabajas con el equipo, solicita acceso a un SUPER_ADMIN o entra
            con la cuenta correcta.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/" className="btn-outline rounded-full px-6">
              Volver al inicio
            </Link>
            <Link href="/login?next=/admin" className="btn-primary rounded-full px-6">
              <FiShield aria-hidden />
              Entrar con otra cuenta
              <FiArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}

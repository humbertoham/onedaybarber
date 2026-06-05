import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { FiArrowLeft, FiScissors } from "react-icons/fi";
import { BRAND } from "@/lib/constants";
import { cn } from "@/lib/utils";

type AuthShellProps = {
  kicker?: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
  footer?: ReactNode;
};

const sizeClass: Record<NonNullable<AuthShellProps["size"]>, string> = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

export function AuthShell({
  kicker = "Acceso",
  title,
  description,
  children,
  size = "md",
  footer,
}: AuthShellProps) {
  return (
    <section className="surface-cream relative min-h-dvh overflow-hidden py-10 sm:py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-[-10%] h-[28rem] w-[28rem] rounded-full bg-brand/10 blur-[140px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-6rem] left-[-8rem] h-[22rem] w-[22rem] rounded-full bg-brand-light/10 blur-[140px]"
      />
      <div className="container-app relative">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white/80 px-3 py-1.5 text-xs font-bold text-neutral-700 backdrop-blur transition hover:border-brand hover:text-brand-dark"
        >
          <FiArrowLeft aria-hidden /> Volver al inicio
        </Link>
        <div className={cn("mx-auto mt-6", sizeClass[size])}>
          <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-[0_30px_70px_-32px_rgba(23,23,23,0.4)] sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-black shadow-[0_12px_24px_-12px_rgba(208,136,25,0.85)]">
                <FiScissors aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-dark">
                  {kicker}
                </p>
                <p className="font-display text-sm font-bold uppercase tracking-[0.18em] text-neutral-900">
                  {BRAND.name}
                </p>
              </div>
              <Image
                src={BRAND.logoPath}
                alt=""
                width={36}
                height={36}
                className="ml-auto rounded-xl ring-1 ring-black/5"
              />
            </div>
            <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">
              {title}
            </h1>
            {description && (
              <p className="mt-2 text-sm leading-6 text-neutral-600">{description}</p>
            )}
            <div className="mt-6">{children}</div>
            {footer && (
              <div className="mt-6 border-t border-stone-100 pt-5 text-center text-xs text-neutral-500">
                {footer}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default AuthShell;

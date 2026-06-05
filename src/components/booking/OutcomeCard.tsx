import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone = "success" | "warning" | "danger" | "info";

const toneIcon: Record<Tone, string> = {
  success:
    "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_18px_36px_-18px_rgba(5,150,105,0.7)]",
  warning:
    "bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-[0_18px_36px_-18px_rgba(217,119,6,0.7)]",
  danger:
    "bg-gradient-to-br from-rose-500 to-rose-700 text-white shadow-[0_18px_36px_-18px_rgba(225,29,72,0.7)]",
  info:
    "bg-gradient-to-br from-neutral-900 to-neutral-700 text-white shadow-[0_18px_36px_-18px_rgba(0,0,0,0.5)]",
};

const toneRing: Record<Tone, string> = {
  success: "from-emerald-50 via-white to-white",
  warning: "from-amber-50 via-white to-white",
  danger: "from-rose-50 via-white to-white",
  info: "from-cream via-white to-white",
};

const toneKicker: Record<Tone, string> = {
  success: "text-emerald-700",
  warning: "text-amber-700",
  danger: "text-rose-700",
  info: "text-brand-dark",
};

type OutcomeCardProps = {
  tone: Tone;
  icon: ReactNode;
  kicker: string;
  title: string;
  description: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
};

export function OutcomeCard({
  tone,
  icon,
  kicker,
  title,
  description,
  children,
  footer,
}: OutcomeCardProps) {
  return (
    <div
      className={cn(
        "relative mx-auto max-w-2xl overflow-hidden rounded-3xl border border-stone-200/80 bg-gradient-to-br p-8 text-center shadow-[0_30px_70px_-40px_rgba(23,23,23,0.45)] sm:p-10",
        toneRing[tone]
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-brand/10 blur-3xl"
      />
      <div className="relative">
        <div
          className={cn(
            "mx-auto grid h-16 w-16 place-items-center rounded-full",
            toneIcon[tone]
          )}
        >
          {icon}
        </div>
        <p
          className={cn(
            "mt-6 text-[10px] font-bold uppercase tracking-[0.22em]",
            toneKicker[tone]
          )}
        >
          {kicker}
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl">
          {title}
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-neutral-600 sm:text-base">
          {description}
        </p>
        {children && <div className="mt-5">{children}</div>}
        {footer && <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">{footer}</div>}
      </div>
    </div>
  );
}

export default OutcomeCard;

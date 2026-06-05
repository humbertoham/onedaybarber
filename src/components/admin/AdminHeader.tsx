import type { ReactNode } from "react";
import { FiZap } from "react-icons/fi";

type AdminHeaderProps = {
  title: string;
  description: string;
  action?: ReactNode;
  kicker?: string;
  meta?: ReactNode;
};

export function AdminHeader({
  title,
  description,
  action,
  kicker = "Panel interno",
  meta,
}: AdminHeaderProps) {
  return (
    <header className="relative overflow-hidden rounded-3xl border border-stone-200/80 bg-gradient-to-br from-white via-cream/60 to-brand-soft/40 p-5 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.4)] sm:p-7">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-brand/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-10 h-48 w-48 rounded-full bg-brand-light/15 blur-3xl"
      />
      <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="min-w-0">
          <span className="kicker">
            <FiZap aria-hidden className="text-[0.85rem]" />
            {kicker}
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl md:text-[2.6rem]">
            {title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600 sm:text-base sm:leading-7">
            {description}
          </p>
          {meta && <div className="mt-3 flex flex-wrap gap-2">{meta}</div>}
        </div>
        {action && <div className="shrink-0 self-start md:self-end">{action}</div>}
      </div>
    </header>
  );
}

export default AdminHeader;

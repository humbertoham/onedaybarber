import type { IconType } from "react-icons";
import { cn } from "@/lib/utils";

export type StatTone = "brand" | "info" | "success" | "warning" | "danger" | "neutral";

const toneRing: Record<StatTone, string> = {
  brand: "from-brand-soft to-white text-brand-dark",
  info: "from-blue-50 to-white text-blue-700",
  success: "from-emerald-50 to-white text-emerald-700",
  warning: "from-amber-50 to-white text-amber-700",
  danger: "from-rose-50 to-white text-rose-700",
  neutral: "from-neutral-100 to-white text-neutral-700",
};

const toneIcon: Record<StatTone, string> = {
  brand:
    "bg-gradient-to-br from-brand to-brand-dark text-black shadow-[0_10px_22px_-14px_rgba(208,136,25,0.85)]",
  info: "bg-blue-600 text-white shadow-[0_10px_22px_-14px_rgba(37,99,235,0.6)]",
  success:
    "bg-emerald-600 text-white shadow-[0_10px_22px_-14px_rgba(5,150,105,0.6)]",
  warning:
    "bg-amber-500 text-white shadow-[0_10px_22px_-14px_rgba(217,119,6,0.6)]",
  danger: "bg-rose-600 text-white shadow-[0_10px_22px_-14px_rgba(225,29,72,0.6)]",
  neutral: "bg-neutral-900 text-white",
};

type AdminStatCardProps = {
  label: string;
  value: string;
  helper: string;
  icon: IconType;
  tone?: StatTone;
};

export function AdminStatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone = "brand",
}: AdminStatCardProps) {
  return (
    <article
      className={cn(
        "group relative overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-5 shadow-[0_22px_40px_-32px_rgba(23,23,23,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_30px_50px_-32px_rgba(23,23,23,0.4)]"
      )}
    >
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-60",
          toneRing[tone]
        )}
        style={{ mixBlendMode: "multiply", maskImage: "radial-gradient(circle at top right, black 0%, transparent 70%)" }}
      />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-neutral-500">
            {label}
          </p>
          <p className="mt-2 font-display text-3xl font-bold leading-tight text-neutral-950 sm:text-[2rem]">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-lg",
            toneIcon[tone]
          )}
        >
          <Icon aria-hidden />
        </div>
      </div>
      <p className="relative mt-4 text-sm leading-6 text-neutral-500">{helper}</p>
    </article>
  );
}

export default AdminStatCard;

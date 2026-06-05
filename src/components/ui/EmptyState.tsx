import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "grid place-items-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-gradient-to-b from-white to-cream/60 px-6 py-10 text-center",
        className
      )}
    >
      {icon && (
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-dark">
          {icon}
        </div>
      )}
      <p className="text-base font-bold text-neutral-950">{title}</p>
      {description && (
        <p className="max-w-md text-sm leading-6 text-neutral-500">{description}</p>
      )}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export default EmptyState;

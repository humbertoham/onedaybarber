import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type SectionCardProps = HTMLAttributes<HTMLElement> & {
  title?: ReactNode;
  description?: ReactNode;
  kicker?: ReactNode;
  action?: ReactNode;
  bodyClassName?: string;
  headerClassName?: string;
  as?: ElementType;
};

export function SectionCard({
  title,
  description,
  kicker,
  action,
  className,
  bodyClassName,
  headerClassName,
  children,
  as: Tag = "section",
  ...props
}: SectionCardProps) {
  return (
    <Tag
      className={cn(
        "rounded-3xl border border-stone-200/80 bg-white p-5 shadow-[0_22px_40px_-32px_rgba(23,23,23,0.35)] sm:p-6",
        className
      )}
      {...props}
    >
      {(title || description || action || kicker) && (
        <header
          className={cn(
            "flex flex-col justify-between gap-3 md:flex-row md:items-end",
            headerClassName
          )}
        >
          <div className="min-w-0">
            {kicker && <span className="kicker">{kicker}</span>}
            {title && (
              <h2 className="mt-2 font-display text-xl font-bold text-neutral-950 md:text-2xl">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-1.5 text-sm leading-6 text-neutral-500">
                {description}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn(title || description ? "mt-5" : "", bodyClassName)}>
        {children}
      </div>
    </Tag>
  );
}

export default SectionCard;

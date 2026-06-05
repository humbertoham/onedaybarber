import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  tone?: "light" | "dark";
  className?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  tone = "light",
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "max-w-3xl",
        align === "center" && "mx-auto text-center",
        className
      )}
    >
      {eyebrow && (
        <span
          className={cn(
            "eyebrow",
            tone === "dark" ? "eyebrow-dark" : "eyebrow-light"
          )}
        >
          {eyebrow}
        </span>
      )}
      <h2
        className={cn(
          "mt-4 font-display text-3xl font-bold leading-[1.08] tracking-tight md:text-5xl",
          tone === "dark" ? "text-white" : "text-neutral-950"
        )}
      >
        {title}
      </h2>
      {description && (
        <p
          className={cn(
            "mt-4 text-base leading-7 md:text-lg md:leading-8",
            tone === "dark" ? "text-white/70" : "text-neutral-600"
          )}
        >
          {description}
        </p>
      )}
    </div>
  );
}

export default SectionHeading;

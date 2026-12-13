import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0] || "OD";
  const letters = parts.length === 1 ? first.slice(0, 2) : first[0] + parts[parts.length - 1][0];
  return letters.toLocaleUpperCase("es-MX");
}

export default function InitialsAvatar({ name, decorative = false, label, className, ...props }: HTMLAttributes<HTMLSpanElement> & {
  name: string; decorative?: boolean; label?: string;
}) {
  return <span className={cn("inline-grid shrink-0 place-items-center rounded-sm bg-cream font-bold leading-none text-foreground", className)}
    aria-hidden={decorative ? true : undefined} aria-label={decorative ? undefined : label ?? "Iniciales de " + name} {...props}>
    {getInitials(name)}
  </span>;
}

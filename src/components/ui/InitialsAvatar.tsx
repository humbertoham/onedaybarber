import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const PALETTE = [
  { background: "#fef3c7", border: "#f59e0b", text: "#78350f" },
  { background: "#dcfce7", border: "#22c55e", text: "#14532d" },
  { background: "#dbeafe", border: "#3b82f6", text: "#1e3a8a" },
  { background: "#fae8ff", border: "#c026d3", text: "#701a75" },
  { background: "#fee2e2", border: "#ef4444", text: "#7f1d1d" },
  { background: "#ccfbf1", border: "#14b8a6", text: "#134e4a" },
] as const;

function hashName(name: string) {
  return name.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

export function getInitials(name: string) {
  const cleanName = name.trim().replace(/\s+/g, " ");
  if (!cleanName) return "OD";

  const parts = cleanName.split(" ");
  const letters =
    parts.length === 1
      ? parts[0].slice(0, 2)
      : `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`;

  return letters.toLocaleUpperCase("es-MX");
}

type InitialsAvatarProps = HTMLAttributes<HTMLSpanElement> & {
  name: string;
  decorative?: boolean;
  label?: string;
};

export function InitialsAvatar({
  name,
  decorative = false,
  label,
  className,
  style,
  ...props
}: InitialsAvatarProps) {
  const colors = PALETTE[hashName(name) % PALETTE.length];

  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-2xl border text-center font-display font-bold leading-none",
        className
      )}
      style={{
        backgroundColor: colors.background,
        borderColor: colors.border,
        color: colors.text,
        ...style,
      }}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : label ?? `Avatar de ${name}`}
      {...props}
    >
      {getInitials(name)}
    </span>
  );
}

export default InitialsAvatar;

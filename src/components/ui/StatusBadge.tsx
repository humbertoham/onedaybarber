import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type StatusTone =
  | "neutral"
  | "brand"
  | "success"
  | "warning"
  | "info"
  | "danger"
  | "purple";

const toneClass: Record<StatusTone, string> = {
  neutral: "pill pill-neutral",
  brand: "pill pill-brand",
  success: "pill pill-success",
  warning: "pill pill-warning",
  info: "pill pill-info",
  danger: "pill pill-danger",
  purple: "pill pill-purple",
};

type StatusBadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: StatusTone;
  dot?: boolean;
};

export function StatusBadge({
  tone = "neutral",
  dot = true,
  className,
  ...props
}: StatusBadgeProps) {
  return (
    <span
      className={cn(toneClass[tone], !dot && "pill-no-dot", className)}
      {...props}
    />
  );
}

export default StatusBadge;

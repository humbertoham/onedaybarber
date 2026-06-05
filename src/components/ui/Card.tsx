import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-stone-200/80 bg-white shadow-[0_18px_50px_-34px_rgba(0,0,0,0.55)]",
        className
      )}
      {...props}
    />
  );
}

export default Card;

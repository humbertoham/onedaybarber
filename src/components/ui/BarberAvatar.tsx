"use client";

import Image from "next/image";
import { useState } from "react";
import InitialsAvatar from "./InitialsAvatar";
import { cn } from "@/lib/utils";

export default function BarberAvatar({ name, imageUrl, className, portrait = false }: {
  name: string; imageUrl?: string | null; className?: string; portrait?: boolean;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!imageUrl || broken === imageUrl) {
    return <InitialsAvatar name={name} decorative className={cn(portrait && "size-24 text-3xl", className)} />;
  }
  // Uploads are compressed WebP files served directly by the configured image domain.
  return <Image unoptimized src={imageUrl} alt={portrait ? "Retrato de " + name : ""} width={portrait ? 480 : 128}
    height={portrait ? 480 : 128} loading="lazy" onError={() => setBroken(imageUrl)}
    className={cn("shrink-0 object-cover", portrait ? "absolute inset-0 size-full object-[50%_35%]" : "rounded-sm", className)} />;
}

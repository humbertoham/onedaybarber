"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

export default function ServicePhoto({ url, alt = "", className, fallback, eager = false, sizes, children }: {
  url?: string | null; alt?: string; className?: string; fallback?: ReactNode; eager?: boolean; sizes?: string; children?: ReactNode;
}) {
  const [broken, setBroken] = useState<string>();
  if (!url || broken === url) return fallback ?? null;
  const responsive = !!sizes && url.startsWith("/images/editorial/");
  return <>
    <Image unoptimized={!responsive} sizes={responsive ? sizes : undefined} src={url} alt={alt} width={480} height={320} className={className}
      loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} onError={() => setBroken(url)} />
    {children}
  </>;
}

import type { ReactNode } from "react";
import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";
import BrandLink from "@/components/layout/BrandLink";

export default function AuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh content-center bg-cream px-4 py-8">
      <section className="mx-auto w-full max-w-md border border-border bg-white p-5 sm:p-9">
        <BrandLink />
        <h1 className="mt-8 text-3xl font-bold sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">{description}</p>
        <div className="mt-6">{children}</div>
        <Link className="text-link mt-4" href="/"><FiArrowLeft aria-hidden="true" /> Volver al sitio</Link>
      </section>
    </div>
  );
}

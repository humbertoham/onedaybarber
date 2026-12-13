"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/client-api";

export function AdminError({ error }: { error?: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  const conflicts = error instanceof ApiError ? error.conflicts : [];
  return <div role="alert" className="rounded-sm bg-rose-50 p-3 text-sm text-rose-900">
    <p>{message}</p>
    {!!conflicts.length && <ul className="mt-2 space-y-1">{conflicts.map((id) =>
      <li key={id}><Link className="break-all underline" href={"/admin/citas?cita=" + id}>Abrir cita {id}</Link></li>,
    )}</ul>}
  </div>;
}

export function AdminField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block min-w-0 text-sm font-semibold">{label}{children}</label>;
}

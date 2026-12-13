"use client";

import Link from "next/link";
import type { RefObject } from "react";
import { FiArrowUpRight, FiX } from "react-icons/fi";
import { navItems } from "@/data/navItems";
import BrandLink from "./BrandLink";

export default function MobileNav({ dialog, pathname, onClose }: {
  dialog: RefObject<HTMLDialogElement | null>;
  pathname: string;
  onClose: () => void;
}) {
  function close() { dialog.current?.close(); }

  return (
    <dialog ref={dialog} id="mobile-menu" aria-label="Menú principal" className="mobile-menu" onClose={onClose}>
      <div className="mobile-menu-inner">
        <div className="flex min-h-12 items-center justify-between gap-4 border-b border-border pb-3">
          <BrandLink onNavigate={close} />
          <button type="button" autoFocus className="grid size-11 place-items-center text-xl hover:bg-cream" onClick={close} aria-label="Cerrar menú">
            <FiX aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Navegación móvil" className="mt-6">
          <ul className="divide-y divide-border border-b border-border">
            {navItems.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} onClick={close} aria-current={pathname === href ? "page" : undefined}
                  className="flex min-h-16 items-center justify-between gap-3 text-2xl font-semibold tracking-tight hover:text-muted aria-[current=page]:underline">
                  {label}<FiArrowUpRight className="shrink-0 text-lg" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link className="btn-primary mt-8 self-start px-5" href="/#agenda" onClick={close}>
          Reservar cita <FiArrowUpRight aria-hidden="true" />
        </Link>
      </div>
    </dialog>
  );
}

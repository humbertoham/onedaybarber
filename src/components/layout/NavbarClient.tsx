"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FiArrowUpRight, FiMenu } from "react-icons/fi";
import { navItems } from "@/data/navItems";
import BrandLink from "./BrandLink";
import MobileNav from "./MobileNav";

export default function NavbarClient() {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => { dialog.current?.close(); }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    function closeOnDesktop() {
      if (desktop.matches) dialog.current?.close();
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white">
      <nav className="container-app flex min-h-16 items-center justify-between gap-3 lg:min-h-[4.75rem]" aria-label="Navegación principal">
        <BrandLink />
        <ul className="hidden items-center gap-1 lg:flex xl:gap-4">
          {navItems.map(({ href, label }) => <li key={href}>
            <Link href={href} aria-current={pathname === href ? "page" : undefined} className="site-nav-link">{label}</Link>
          </li>)}
        </ul>
        <div className="flex items-center gap-1 sm:gap-3">
          <Link href="/#agenda" className="btn-gold min-h-10 px-3 sm:min-h-11 sm:px-4">
            <span className="sm:hidden">Reservar</span><span className="hidden sm:inline">Reservar cita</span>
            <FiArrowUpRight className="hidden sm:block" aria-hidden="true" />
          </Link>
          <button type="button" className="grid size-11 place-items-center border border-transparent text-xl hover:bg-cream lg:hidden"
            aria-label="Abrir menú" aria-haspopup="dialog" aria-controls="mobile-menu" aria-expanded={expanded}
            onClick={() => { dialog.current?.showModal(); setExpanded(true); }}>
            <FiMenu aria-hidden="true" />
          </button>
        </div>
      </nav>
      <MobileNav dialog={dialog} pathname={pathname} onClose={() => setExpanded(false)} />
    </header>
  );
}

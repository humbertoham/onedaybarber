"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FiMenu } from "react-icons/fi";
import { motion } from "framer-motion";
import { navItems } from "@/data/navItems";
import { BRAND } from "@/lib/constants";
import { isAdminRole } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { MobileNav } from "./MobileNav";

type NavbarUser = {
  name?: string | null;
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
} | null;

type NavbarClientProps = {
  user: NavbarUser;
};

export function NavbarClient({ user }: NavbarClientProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isAdmin = isAdminRole(user?.role);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 8);
    handler();
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    router.refresh();
    router.push("/");
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-all",
        scrolled
          ? "border-b border-stone-200/70 bg-white/85 shadow-[0_10px_30px_-25px_rgba(0,0,0,0.4)] backdrop-blur-xl"
          : "border-b border-transparent bg-white/70 backdrop-blur-md"
      )}
    >
      <nav className="container-app flex h-20 items-center justify-between gap-4">
        <Link href="/" className="group flex items-center gap-3">
          <span className="relative">
            <Image
              src={BRAND.logoPath}
              alt="Logo de ONE DAY Barbería"
              width={48}
              height={48}
              priority
              className="rounded-2xl shadow-[0_14px_30px_-20px_rgba(0,0,0,0.7)] ring-1 ring-black/5 transition group-hover:scale-105"
            />
            <span className="pointer-events-none absolute inset-0 rounded-2xl bg-brand/0 transition group-hover:bg-brand/15" />
          </span>
          <span className="hidden flex-col text-left sm:flex">
            <span className="font-display text-sm font-bold uppercase tracking-[0.18em] text-neutral-950">
              {BRAND.name}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-dark">
              Barbería
            </span>
          </span>
        </Link>

        <ul className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative rounded-full px-4 py-2 text-sm font-semibold transition",
                    active
                      ? "text-neutral-950"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                  )}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="one-day-active-nav"
                      className="absolute inset-x-3 -bottom-1 h-1 rounded-full bg-brand"
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="hidden items-center gap-2 md:flex">
          {user && !isAdmin && (
            <>
              <Link
                href="/mis-citas"
                className="rounded-full px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-brand-dark"
              >
                Mis citas
              </Link>
              <Link
                href="/cuenta"
                className="rounded-full px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-brand-dark"
              >
                Mi cuenta
              </Link>
            </>
          )}
          {isAdmin && (
            <>
              <Link
                href="/admin"
                className="rounded-full px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-brand-dark transition hover:text-neutral-950"
              >
                Panel admin
              </Link>
              <Link
                href="/cuenta"
                className="rounded-full px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-brand-dark"
              >
                Mi cuenta
              </Link>
            </>
          )}
          {user && (
            <button
              type="button"
              onClick={logout}
              className="rounded-full px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-neutral-950"
            >
              Salir
            </button>
          )}
          {!user && (
            <Link
              href="/login"
              className="rounded-full px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-brand-dark"
            >
              Iniciar sesión
            </Link>
          )}
          <Link href="/reservar" className="btn-primary h-10 rounded-full px-4 text-sm">
            Reservar cita
          </Link>
        </div>

        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-2xl border border-stone-200 bg-white text-neutral-950 transition hover:border-brand md:hidden"
          aria-label="Abrir menu"
          aria-controls="mobile-menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <FiMenu aria-hidden />
        </button>
      </nav>

      <MobileNav
        open={open}
        items={navItems}
        pathname={pathname}
        user={user}
        onLogout={logout}
        onClose={() => setOpen(false)}
      />
    </header>
  );
}

export default NavbarClient;

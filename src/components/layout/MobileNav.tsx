"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { FiX, FiMapPin, FiPhone, FiArrowRight } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import type { NavItem } from "@/lib/types";
import { BRAND, CONTACT } from "@/lib/constants";
import { isAdminRole } from "@/lib/roles";
import { cn } from "@/lib/utils";

type MobileNavProps = {
  open: boolean;
  items: NavItem[];
  pathname: string;
  user?: {
    role: "USER" | "ADMIN" | "SUPER_ADMIN";
    name?: string | null;
  } | null;
  onLogout?: () => void;
  onClose: () => void;
};

export function MobileNav({ open, items, pathname, user, onLogout, onClose }: MobileNavProps) {
  const isAdmin = isAdminRole(user?.role);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            className="fixed inset-0 z-40 bg-neutral-950/55 backdrop-blur-sm md:hidden"
            aria-label="Cerrar menú"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.aside
            id="mobile-menu"
            className="fixed right-0 top-0 z-50 flex h-dvh w-[88%] max-w-sm flex-col bg-gradient-to-b from-white via-white to-cream/40 text-neutral-950 shadow-2xl md:hidden"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
          >
            <div className="flex items-center justify-between border-b border-stone-200/70 px-4 py-4">
              <Link href="/" className="flex items-center gap-3" onClick={onClose}>
                <Image
                  src={BRAND.logoPath}
                  alt="Logo de ONE DAY Barbería"
                  width={42}
                  height={42}
                  className="rounded-xl ring-1 ring-black/5"
                />
                <span className="grid">
                  <span className="font-display text-sm font-bold uppercase tracking-[0.18em]">
                    {BRAND.name}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-dark">
                    Barbería
                  </span>
                </span>
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="grid h-10 w-10 place-items-center rounded-full hover:bg-neutral-100"
                aria-label="Cerrar menú"
              >
                <FiX aria-hidden />
              </button>
            </div>

            <nav className="px-4 py-5" aria-label="Navegación móvil">
              <ul className="grid gap-1.5">
                {items.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className={cn(
                          "flex items-center justify-between rounded-2xl px-4 py-3 text-base font-semibold transition",
                          active
                            ? "bg-gradient-to-r from-brand-soft to-white text-neutral-950 ring-1 ring-brand/30"
                            : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950"
                        )}
                        aria-current={active ? "page" : undefined}
                      >
                        {item.label}
                        <FiArrowRight
                          aria-hidden
                          className={cn(
                            "transition",
                            active ? "text-brand-dark" : "text-neutral-400"
                          )}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="px-4">
              <div className="mb-3 grid gap-2">
                {user && !isAdmin && (
                  <>
                    <Link
                      href="/mis-citas"
                      onClick={onClose}
                      className="btn-outline w-full"
                    >
                      Mis citas
                    </Link>
                    <Link
                      href="/cuenta"
                      onClick={onClose}
                      className="btn-outline w-full"
                    >
                      Mi cuenta
                    </Link>
                  </>
                )}
                {isAdmin && (
                  <>
                    <Link
                      href="/admin"
                      onClick={onClose}
                      className="btn-outline w-full"
                    >
                      Panel admin
                    </Link>
                    <Link
                      href="/cuenta"
                      onClick={onClose}
                      className="btn-outline w-full"
                    >
                      Mi cuenta
                    </Link>
                  </>
                )}
                {user && onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLogout();
                    }}
                    className="btn-outline w-full"
                  >
                    Salir
                  </button>
                )}
                {!user && (
                  <Link
                    href="/login"
                    onClick={onClose}
                    className="btn-outline w-full"
                  >
                    Iniciar sesión
                  </Link>
                )}
              </div>
              <Link
                href="/reservar"
                onClick={onClose}
                className="btn-primary w-full"
              >
                Reservar cita
              </Link>
            </div>

            <div className="mt-5 px-4">
              <div className="rounded-2xl border border-stone-200 bg-gradient-to-br from-cream to-white p-4">
                <p className="kicker">Contacto rápido</p>
                <div className="mt-3 grid gap-2 text-sm text-neutral-700">
                  <a
                    href={CONTACT.whatsappHref}
                    className="inline-flex items-center gap-2 font-bold text-emerald-700 hover:text-emerald-900"
                  >
                    <FaWhatsapp aria-hidden /> WhatsApp
                  </a>
                  <a href={CONTACT.phoneHref} className="inline-flex items-center gap-2">
                    <FiPhone aria-hidden /> {CONTACT.phone}
                  </a>
                  <p className="inline-flex items-start gap-2">
                    <FiMapPin className="mt-0.5" aria-hidden />
                    <span>{CONTACT.address}</span>
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-auto border-t border-stone-200/70 px-4 py-4 text-xs font-semibold text-neutral-500">
              {BRAND.tagline}
            </p>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

export default MobileNav;

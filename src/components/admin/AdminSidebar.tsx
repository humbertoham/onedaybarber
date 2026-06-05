"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  FiCalendar,
  FiClipboard,
  FiClock,
  FiHome,
  FiList,
  FiMenu,
  FiScissors,
  FiShield,
  FiUserCheck,
  FiUsers,
  FiX,
} from "react-icons/fi";
import type { IconType } from "react-icons";
import { adminNavItems } from "@/data/navItems";
import { cn } from "@/lib/utils";
import AdminIdentityCard from "./AdminIdentityCard";

type IconKey =
  | "/admin"
  | "/admin/agenda"
  | "/admin/calendario"
  | "/admin/citas"
  | "/admin/horarios"
  | "/admin/servicios"
  | "/admin/barberos"
  | "/admin/clientes"
  | "/admin/usuarios"
  | "/admin/auditoria";

const iconMap: Record<IconKey, IconType> = {
  "/admin": FiHome,
  "/admin/agenda": FiList,
  "/admin/calendario": FiCalendar,
  "/admin/citas": FiCalendar,
  "/admin/horarios": FiClock,
  "/admin/servicios": FiScissors,
  "/admin/barberos": FiUserCheck,
  "/admin/clientes": FiUsers,
  "/admin/usuarios": FiShield,
  "/admin/auditoria": FiClipboard,
};

const groups: Array<{ label: string; hrefs: string[] }> = [
  { label: "Operación", hrefs: ["/admin", "/admin/agenda", "/admin/calendario", "/admin/citas"] },
  { label: "Catálogo", hrefs: ["/admin/horarios", "/admin/servicios", "/admin/barberos"] },
  { label: "Clientes & sistema", hrefs: ["/admin/clientes", "/admin/usuarios", "/admin/auditoria"] },
];

function NavList({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Administración" className="grid gap-5">
      {groups.map((group) => {
        const items = adminNavItems.filter((item) => group.hrefs.includes(item.href));
        if (items.length === 0) return null;
        return (
          <div key={group.label} className="grid gap-1">
            <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              {group.label}
            </p>
            <ul className="grid gap-1">
              {items.map((item) => {
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = iconMap[item.href as IconKey] ?? FiHome;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition",
                        active
                          ? "bg-gradient-to-r from-brand-soft to-white text-neutral-950 shadow-[0_8px_20px_-18px_rgba(208,136,25,0.6)] ring-1 ring-brand/30"
                          : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                      )}
                      aria-current={active ? "page" : undefined}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full transition-all",
                          active ? "bg-brand opacity-100" : "opacity-0"
                        )}
                      />
                      <span
                        className={cn(
                          "grid h-8 w-8 place-items-center rounded-xl text-base transition",
                          active
                            ? "bg-brand text-black shadow-[0_8px_18px_-12px_rgba(208,136,25,0.85)]"
                            : "bg-neutral-100 text-neutral-500 group-hover:bg-white group-hover:text-brand-dark"
                        )}
                      >
                        <Icon aria-hidden />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminSidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const currentItem = adminNavItems.find((item) =>
    item.href === "/admin"
      ? pathname === "/admin"
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <>
      {/* Mobile topbar */}
      <div className="sticky top-20 z-30 -mx-1 mb-1 flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white/85 px-3 py-2 shadow-[0_18px_40px_-32px_rgba(23,23,23,0.4)] backdrop-blur lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-black">
            <FiHome aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-dark">
              ONE DAY · Admin
            </p>
            <p className="truncate text-sm font-bold text-neutral-950">
              {currentItem?.label ?? "Panel"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid h-10 w-10 place-items-center rounded-xl border border-stone-200 bg-white text-neutral-700"
          aria-label="Abrir menú admin"
          aria-controls="admin-mobile-menu"
          aria-expanded={open}
        >
          <FiMenu aria-hidden />
        </button>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden rounded-3xl border border-stone-200/80 bg-white/90 p-4 shadow-[0_30px_60px_-40px_rgba(23,23,23,0.45)] backdrop-blur lg:sticky lg:top-28 lg:block lg:h-[calc(100dvh-8rem)] lg:overflow-y-auto admin-scroll">
        <div className="mb-5 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-cream via-white to-white px-3 py-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-black shadow-[0_10px_20px_-12px_rgba(208,136,25,0.85)]">
            <FiScissors aria-hidden />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-dark">
              ONE DAY
            </p>
            <h2 className="font-display text-lg font-bold leading-tight text-neutral-950">
              Panel admin
            </h2>
          </div>
        </div>
        <NavList pathname={pathname} />

        <div className="mt-6 rounded-2xl border border-stone-200 bg-gradient-to-br from-brand-soft/60 to-cream p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-dark">
            Atajo
          </p>
          <p className="mt-1 text-sm font-bold text-neutral-950">Agenda de hoy</p>
          <p className="mt-1 text-xs leading-5 text-neutral-600">
            Abre la vista operativa con WhatsApp y bloqueos rápidos.
          </p>
          <Link
            href="/admin/agenda"
            className="btn-primary mt-3 h-9 w-full rounded-xl text-xs"
          >
            Ir a agenda
          </Link>
        </div>

        <div className="mt-4">
          <AdminIdentityCard />
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-neutral-950/55 backdrop-blur-sm animate-fade-in lg:hidden"
          onClick={() => setOpen(false)}
        >
          <div
            id="admin-mobile-menu"
            role="dialog"
            aria-modal="true"
            className="absolute right-0 top-0 h-full w-[85%] max-w-sm overflow-y-auto bg-white p-4 shadow-2xl animate-modal-in admin-scroll"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-black">
                  <FiScissors aria-hidden />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-dark">
                    ONE DAY
                  </p>
                  <h2 className="font-display text-base font-bold text-neutral-950">
                    Panel admin
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar menú"
                className="grid h-10 w-10 place-items-center rounded-xl border border-stone-200 bg-white text-neutral-700"
              >
                <FiX aria-hidden />
              </button>
            </div>
            <NavList pathname={pathname} onNavigate={() => setOpen(false)} />
            <div className="mt-5">
              <AdminIdentityCard compact />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default AdminSidebar;

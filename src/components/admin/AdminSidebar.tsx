"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { FiCalendar, FiClipboard, FiGrid, FiImage, FiLogOut, FiScissors, FiSettings, FiUser, FiUsers } from "react-icons/fi";
import { adminNavItems } from "@/data/navItems";
import { sendJson } from "@/lib/client-api";

const icons = [FiGrid, FiCalendar, FiClipboard, FiUsers, FiScissors, FiScissors, FiUser, FiImage, FiSettings];

export default function AdminSidebar() {
  const path = usePathname();
  return <aside className="min-w-0 border-b border-border py-3 lg:sticky lg:top-0 lg:self-start lg:border-b-0 lg:border-r lg:py-8 lg:pr-5">
    <nav aria-label="Administración">
      <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
        {adminNavItems.map(({ href, label }, index) => {
          const Icon = icons[index];
          return <li key={href}>
            <Link href={href} aria-current={path === href ? "page" : undefined}
              className="admin-nav-link flex min-h-11 items-center gap-2 rounded-sm px-2.5 text-sm font-semibold lg:gap-3">
              {Icon && <Icon className="shrink-0 text-base" aria-hidden="true" />}{label}
            </Link>
          </li>;
        })}
      </ul>
    </nav>
  </aside>;
}

export function AdminSignOut() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function logout() {
    setBusy(true);
    setFailed(false);
    try {
      await sendJson("/api/auth/logout", "POST", {});
      window.location.replace(new URL("/admin/login", window.location.origin).href);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return <div className="flex flex-wrap items-center justify-end gap-x-3">
    {failed && <p role="alert" className="text-sm text-danger">Intenta cerrar sesión de nuevo.</p>}
    <button type="button" onClick={logout} disabled={busy} className="btn-ghost px-2.5">
      <FiLogOut aria-hidden="true" /> {busy ? "Saliendo…" : "Cerrar sesión"}
    </button>
  </div>;
}

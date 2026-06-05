"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiLogOut, FiUser } from "react-icons/fi";
import type { UserRole } from "@/lib/types";

type WhoamiUser = {
  id: string;
  name: string;
  role: UserRole;
  isActive: boolean;
};

type WhoamiResponse = {
  ok?: boolean;
  user?: WhoamiUser | null;
};

const roleLabel: Record<UserRole, string> = {
  USER: "Usuario",
  ADMIN: "Admin",
  SUPER_ADMIN: "Super admin",
};

export function AdminIdentityCard({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [user, setUser] = useState<WhoamiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const res = await fetch("/api/admin/whoami", { cache: "no-store" });
        const data = (await res.json().catch(() => null)) as WhoamiResponse | null;
        if (!mounted) return;
        setUser(data?.user ?? null);
      } catch {
        if (mounted) setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      router.refresh();
      router.push("/");
    } finally {
      setLoggingOut(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-3 text-xs text-neutral-500">
        Cargando sesión...
      </div>
    );
  }

  if (!user) return null;

  return (
    <div
      className={
        compact
          ? "flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3"
          : "rounded-2xl border border-stone-200 bg-gradient-to-br from-white to-cream/40 p-3"
      }
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-dark">
        <FiUser aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-neutral-950">{user.name}</p>
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-brand-dark">
          {roleLabel[user.role]}
        </p>
      </div>
      <button
        type="button"
        onClick={logout}
        disabled={loggingOut}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-stone-200 bg-white text-neutral-600 transition hover:border-red-300 hover:text-red-600 disabled:opacity-60"
        aria-label="Cerrar sesión"
        title="Cerrar sesión"
      >
        <FiLogOut aria-hidden />
      </button>
    </div>
  );
}

export default AdminIdentityCard;

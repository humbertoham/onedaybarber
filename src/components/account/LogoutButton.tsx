"use client";

import { useRouter } from "next/navigation";

export function LogoutButton({ className = "btn-outline rounded-full" }: { className?: string }) {
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    router.push("/");
    router.refresh();
  }

  return (
    <button type="button" onClick={logout} className={className}>
      Cerrar sesión
    </button>
  );
}

export default LogoutButton;

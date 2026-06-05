import type { NavItem } from "@/lib/types";

export const navItems: NavItem[] = [
  { href: "/", label: "Inicio" },
  { href: "/servicios", label: "Servicios" },
  { href: "/barberos", label: "Barberos" },
  { href: "/nosotros", label: "Nosotros" },
  { href: "/contacto", label: "Contacto" },
];

export const adminNavItems: NavItem[] = [
  { href: "/admin", label: "Resumen" },
  { href: "/admin/analytics", label: "Analiticas" },
  { href: "/admin/agenda", label: "Agenda" },
  { href: "/admin/calendario", label: "Calendario" },
  { href: "/admin/citas", label: "Citas" },
  { href: "/admin/horarios", label: "Horarios" },
  { href: "/admin/servicios", label: "Servicios" },
  { href: "/admin/barberos", label: "Barberos" },
  { href: "/admin/clientes", label: "Clientes" },
  { href: "/admin/usuarios", label: "Usuarios" },
  { href: "/admin/auditoria", label: "Auditoria" },
];

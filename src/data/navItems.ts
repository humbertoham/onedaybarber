import type { NavItem } from "@/lib/types";

export const navItems: NavItem[] = [
  { href: "/", label: "Inicio" },
  { href: "/servicios", label: "Servicios" },
  { href: "/cortes", label: "Cortes" },
  { href: "/barberos", label: "Barberos" },
  { href: "/calendario", label: "Calendario" },
  { href: "/nosotros", label: "Nosotros" },
  { href: "/contacto", label: "Contacto" },
];

export const adminNavItems: NavItem[] = [
  { href: "/admin", label: "Resumen" },
  { href: "/admin/calendario", label: "Calendario" },
  { href: "/admin/citas", label: "Reservaciones" },
  { href: "/admin/barberos", label: "Barberos" },
  { href: "/admin/servicios", label: "Servicios" },
  { href: "/admin/cortes", label: "Cortes" },
  { href: "/admin/clientes", label: "Clientes" },
  { href: "/admin/fotos", label: "Fotografías" },
  { href: "/admin/ajustes", label: "Ajustes" },
];

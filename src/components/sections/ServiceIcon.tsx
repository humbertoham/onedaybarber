import {
  FaCrown,
  FaCut,
  FaMagic,
  FaRegStar,
  FaUserTie,
} from "react-icons/fa";
import { GiRazor } from "react-icons/gi";
import type { ComponentType } from "react";
import type { ServiceIcon as ServiceIconName } from "@/lib/types";

const iconMap = {
  scissors: FaCut,
  fade: FaRegStar,
  beard: FaUserTie,
  razor: GiRazor,
  spark: FaMagic,
  crown: FaCrown,
} satisfies Record<ServiceIconName, ComponentType<{ className?: string }>>;

export function ServiceIcon({ name, className }: { name: ServiceIconName; className?: string }) {
  const Icon = iconMap[name];
  return <Icon className={className} aria-hidden />;
}

export default ServiceIcon;

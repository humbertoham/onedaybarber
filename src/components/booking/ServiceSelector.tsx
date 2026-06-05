import { FiCheck, FiClock } from "react-icons/fi";
import type { Service } from "@/lib/types";
import { cn, formatDuration, formatMXNFromCents } from "@/lib/utils";
import ServiceIcon from "@/components/sections/ServiceIcon";

type ServiceSelectorProps = {
  services: Service[];
  selectedServiceId?: string;
  onSelect: (service: Service) => void;
};

export function ServiceSelector({
  services,
  selectedServiceId,
  onSelect,
}: ServiceSelectorProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {services.map((service) => {
        const active = selectedServiceId === service.id;
        return (
          <button
            key={service.id}
            type="button"
            onClick={() => onSelect(service)}
            aria-pressed={active}
            className={cn(
              "group relative overflow-hidden rounded-2xl border p-4 text-left transition",
              active
                ? "border-brand bg-gradient-to-br from-brand-soft via-white to-white ring-2 ring-brand/30 shadow-[0_18px_40px_-22px_rgba(208,136,25,0.6)]"
                : "border-stone-200 bg-white hover:-translate-y-0.5 hover:border-brand/60 hover:shadow-[0_18px_40px_-30px_rgba(23,23,23,0.4)]"
            )}
          >
            {active && (
              <span
                aria-hidden
                className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-brand text-black shadow-[0_8px_16px_-8px_rgba(208,136,25,0.85)]"
              >
                <FiCheck />
              </span>
            )}
            <div className="flex items-start justify-between gap-3">
              <span
                className={cn(
                  "grid h-11 w-11 place-items-center rounded-2xl transition",
                  active
                    ? "bg-gradient-to-br from-brand to-brand-dark text-black shadow-[0_10px_22px_-12px_rgba(208,136,25,0.85)]"
                    : "bg-neutral-950 text-brand-light group-hover:bg-neutral-900"
                )}
              >
                <ServiceIcon name={service.icon ?? "scissors"} className="h-5 w-5" />
              </span>
              <span className="font-display text-sm font-bold tabular-nums text-neutral-950">
                {formatMXNFromCents(service.priceCents)}
              </span>
            </div>
            <h3 className="mt-4 font-display text-base font-bold text-neutral-950">
              {service.name}
            </h3>
            <p className="mt-1 text-sm leading-6 text-neutral-600">
              {service.description}
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-neutral-500">
              <FiClock aria-hidden className="text-brand-dark" />
              {formatDuration(service.durationMinutes)}
            </p>
          </button>
        );
      })}
    </div>
  );
}

export default ServiceSelector;

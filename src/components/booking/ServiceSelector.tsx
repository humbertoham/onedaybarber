import { FiCheck } from "react-icons/fi";
import { formatDuration, formatMXNFromCents } from "@/lib/utils";
import ServicePhoto from "@/components/ui/ServicePhoto";
import type { Service } from "@/lib/types";

export default function ServiceSelector({ services, selectedServiceId, onSelect }: {
  services: Service[];
  selectedServiceId?: string;
  onSelect: (service: Service) => void;
}) {
  return (
    <div className="grid gap-2">
      {services.map((service) => {
        const active = selectedServiceId === service.id;
        return <button key={service.id} type="button" onClick={() => onSelect(service)} aria-pressed={active} className="booking-choice">
          <span className="booking-choice-mark" aria-hidden="true">{active && <FiCheck size={13} />}</span>
          <ServicePhoto url={service.imageUrl} className="hidden size-12 shrink-0 object-cover sm:block" />
          <span className="min-w-0 flex-1">
            <span className="block break-words font-semibold">{service.name}</span>
            <span className="block break-words text-sm text-muted">{formatDuration(service.durationMinutes)}{service.description && " · " + service.description}</span>
          </span>
          <span className="shrink-0 text-sm font-semibold tabular-nums">{formatMXNFromCents(service.priceCents)}</span>
        </button>;
      })}
    </div>
  );
}

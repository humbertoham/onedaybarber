import { FiCheck } from "react-icons/fi";
import BarberAvatar from "@/components/ui/BarberAvatar";
import type { Barber } from "@/lib/types";

export default function BarberSelector({ barbers, selectedBarberId, onSelect }: {
  barbers: Barber[];
  selectedBarberId?: string;
  onSelect: (barber: Barber) => void;
}) {
  return <div className="grid gap-2">
    {barbers.map((barber) => {
      const active = selectedBarberId === barber.id;
      return <button key={barber.id} type="button" aria-pressed={active} className="booking-choice" onClick={() => onSelect(barber)}>
        <span className="booking-choice-mark" aria-hidden="true">{active && <FiCheck size={13} />}</span>
        <BarberAvatar name={barber.name} imageUrl={barber.imageUrl} className="size-11 shrink-0" />
        <span className="min-w-0">
          <span className="block break-words font-semibold">{barber.name}</span>
          {!!barber.specialties?.length && <span className="block break-words text-sm text-muted">{barber.specialties.join(" · ")}</span>}
        </span>
      </button>;
    })}
  </div>;
}

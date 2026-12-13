import type { TimeSlot } from "@/lib/types";

export default function TimeSlotSelector<T extends TimeSlot>({ slots, selectedTime, onSelect, showLabel = true }: {
  slots: T[]; selectedTime?: string; onSelect: (slot: T) => void; showLabel?: boolean;
}) {
  return <fieldset>
    <legend className={showLabel ? "mb-2 text-sm font-semibold" : "sr-only"}>Horarios disponibles</legend>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {slots.map((slot) => <button type="button" key={slot.id} className="booking-time tabular-nums"
        disabled={!slot.isAvailable} aria-pressed={selectedTime === slot.value} onClick={() => onSelect(slot)}>{slot.label}</button>)}
    </div>
  </fieldset>;
}

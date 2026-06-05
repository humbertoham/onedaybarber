import { FiClock } from "react-icons/fi";
import type { TimeSlot } from "@/lib/types";
import { cn } from "@/lib/utils";

type TimeSlotSelectorProps = {
  slots: TimeSlot[];
  selectedTime?: string;
  onSelect: (slot: TimeSlot) => void;
};

export function TimeSlotSelector({ slots, selectedTime, onSelect }: TimeSlotSelectorProps) {
  const available = slots.filter((slot) => slot.isAvailable).length;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
          <FiClock aria-hidden className="text-brand-dark" />
          Horarios disponibles
        </p>
        <span className="text-xs font-semibold text-neutral-500">
          {available} libres / {slots.length} total
        </span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
        {slots.map((slot) => {
          const active = selectedTime === slot.value;
          return (
            <button
              key={slot.id}
              type="button"
              disabled={!slot.isAvailable}
              onClick={() => onSelect(slot)}
              aria-pressed={active}
              className={cn(
                "h-11 rounded-xl border text-sm font-bold tabular-nums transition disabled:cursor-not-allowed disabled:opacity-35",
                active
                  ? "border-brand bg-gradient-to-b from-brand-light to-brand text-black shadow-[0_10px_22px_-12px_rgba(208,136,25,0.85)]"
                  : "border-stone-200 bg-white text-neutral-700 hover:border-brand hover:text-brand-dark"
              )}
            >
              {slot.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default TimeSlotSelector;

import { FiCalendar } from "react-icons/fi";
import { getTodayInputValue } from "@/lib/utils";

type DateSelectorProps = {
  value?: string;
  onChange: (date: string) => void;
};

export function DateSelector({ value, onChange }: DateSelectorProps) {
  return (
    <div>
      <label
        htmlFor="booking-date"
        className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500"
      >
        Fecha
      </label>
      <div className="relative mt-2">
        <FiCalendar
          aria-hidden
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand-dark"
        />
        <input
          id="booking-date"
          type="date"
          min={getTodayInputValue()}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          className="input h-12 pl-11 text-base font-semibold"
        />
      </div>
      <p className="mt-2 text-sm text-neutral-500">
        Verás horarios reales al elegir servicio, barbero y fecha.
      </p>
    </div>
  );
}

export default DateSelector;

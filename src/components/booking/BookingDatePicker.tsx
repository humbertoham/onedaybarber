"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { addDays, dbDate, shiftMonth } from "@/lib/scheduling";
import type { AvailabilityDay } from "@/lib/types";

const monthLabel = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric", timeZone: "UTC" });
const fullLabel = new Intl.DateTimeFormat("es-MX", { dateStyle: "full", timeZone: "UTC" });
const weekdays = [["Lu", "Lunes"], ["Ma", "Martes"], ["Mi", "Miércoles"], ["Ju", "Jueves"],
  ["Vi", "Viernes"], ["Sá", "Sábado"], ["Do", "Domingo"]];
const arrowOffsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

const dayDescriptions = {
  available: "Con horarios disponibles",
  full: "Sin cupo",
  closed: "Barbería cerrada",
  unavailable: "Sin horarios",
  past: "Fecha pasada",
  outside: "Fuera del periodo de reservación",
  unknown: "Disponibilidad sin consultar",
};

type AvailabilityView = { month: string; onMonthChange: (month: string) => void; days: ReadonlyMap<string, AvailabilityDay>; loading: boolean; showCounts?: boolean };

export default function BookingDatePicker({ value, min, max, onChange, label = "Fecha de la cita", availability, showInput = true }: {
  value: string;
  min: string;
  max: string;
  onChange: (value: string) => void;
  label?: string;
  availability?: AvailabilityView;
  showInput?: boolean;
}) {
  const [browsing, setBrowsing] = useState<string>();
  const descriptionId = useId();
  const month = availability?.month ?? browsing ?? (value || min).slice(0, 7);
  const start = month + "-01";
  const weekday = (dbDate(start).getUTCDay() + 6) % 7;
  const first = addDays(start, -weekday);

  function select(date: string) {
    setBrowsing(undefined);
    if (date && date >= min && date <= max) availability?.onMonthChange(date.slice(0, 7));
    onChange(date);
  }

  function move(by: number) {
    const next = shiftMonth(month, by);
    if (availability) availability.onMonthChange(next);
    else setBrowsing(next);
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const offset = arrowOffsets[event.key];
    if (!offset) return;
    event.preventDefault();
    for (let next = addDays(date, offset); next.slice(0, 7) === month; next = addDays(next, offset)) {
      const target = event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('button[data-date="' + next + '"]:enabled');
      if (target) {
        target.focus();
        return;
      }
    }
  }

  return <div className="booking-date-picker">
    {showInput && <label className="mb-3 block text-sm font-semibold">{label}
      <input className="input mt-1 max-w-52" type="date" min={min} max={max} value={value} required
        onChange={(event) => select(event.target.value)} />
    </label>}
    <div className="booking-date-grid" role="group" aria-label="Calendario de fechas">
      <div className="mb-1 flex items-center justify-between gap-2">
        <button type="button" aria-label="Mes anterior" className="calendar-nav"
          disabled={month <= min.slice(0, 7)} onClick={() => move(-1)}><FiChevronLeft aria-hidden="true" /></button>
        <p aria-live="polite" className="text-center font-semibold first-letter:uppercase">{monthLabel.format(dbDate(start))}</p>
        <button type="button" aria-label="Mes siguiente" className="calendar-nav"
          disabled={month >= max.slice(0, 7)} onClick={() => move(1)}><FiChevronRight aria-hidden="true" /></button>
      </div>
      {availability && <div hidden>
        {Object.entries(dayDescriptions).map(([status, label]) => <span key={status} id={descriptionId + "-" + status}>{label}</span>)}
        {availability.showCounts && [...new Set([...availability.days.values()].map(({ count }) => count).filter(Boolean))]
          .map((count) => <span key={count} id={descriptionId + "-count-" + count}>{count === 1 ? "1 horario disponible" : count + " horarios disponibles"}</span>)}
      </div>}
      <div className="grid grid-cols-7 gap-0.5 text-center" aria-busy={availability?.loading || undefined}>
        {weekdays.map(([short, long]) => <abbr key={short} title={long} className="pb-1 text-xs font-semibold text-muted no-underline">{short}</abbr>)}
        {Array.from({ length: 42 }, (_, index) => {
          const day = addDays(first, index);
          if (day.slice(0, 7) !== month) return <span key={day} />;
          const outside = day < min || day > max;
          const info = availability?.days.get(day);
          const status = day < min ? "past" : day > max ? "outside" : info?.status ?? "unknown";
          const limited = availability?.showCounts && info?.status === "available" && info.count <= 2;
          const today = day === min;
          return <button type="button" key={day} aria-label={fullLabel.format(dbDate(day))} aria-pressed={value === day}
            aria-current={today ? "date" : undefined}
            aria-describedby={availability ? descriptionId + "-" + (availability.showCounts && info?.count ? "count-" + info.count : status) : undefined}
            disabled={outside || Boolean(availability && status !== "available")}
            data-date={day}
            data-status={limited ? "limited" : availability ? status : undefined}
            data-count={availability?.showCounts && info?.count ? info.count : undefined}
            title={availability?.showCounts && info?.count ? info.count + (info.count === 1 ? " horario disponible" : " horarios disponibles") : undefined}
            className="booking-day tabular-nums"
            onClick={() => select(day)} onKeyDown={(event) => moveFocus(event, day)}>{Number(day.slice(-2))}</button>;
        })}
      </div>
    </div>
  </div>;
}

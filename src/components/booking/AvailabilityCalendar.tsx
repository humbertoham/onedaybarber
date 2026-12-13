"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FiArrowRight, FiChevronLeft, FiChevronRight, FiClock } from "react-icons/fi";
import BookingDatePicker from "./BookingDatePicker";
import TimeSlotSelector from "./TimeSlotSelector";
import { dateLabel } from "@/lib/display";
import { addDays, dbDate, startOfWeek } from "@/lib/scheduling";
import { useApi } from "@/lib/use-api";
import type { AvailabilityDay, AvailabilityMonth, AvailabilitySlot, AvailabilityTimes, BookingWindow } from "@/lib/types";

const emptyMessages = {
  available: "",
  closed: "La barbería está cerrada ese día.",
  full: "Ese día ya no tiene cupo. Elige otra fecha.",
  unavailable: "No hay horarios para ese día. Elige otra fecha.",
};
const modes = { month: "Mes", week: "Semana", day: "Día" } as const;
type Mode = keyof typeof modes;
const weekdays = new Intl.DateTimeFormat("es-MX", { weekday: "short", timeZone: "UTC" });

function calendarUrl(serviceId: string, barberId: string | undefined, period: { month: string } | { week: string } | { date: string }) {
  const params = new URLSearchParams({ serviceId, ...period });
  if (barberId) params.set("barberId", barberId);
  return "/api/availability/calendar?" + params.toString();
}

export default function AvailabilityCalendar({
  serviceId, barberId, today, lastDate, date, selectedTime, onDateChange, onTimeChange,
  refreshKey = 0, showDateInput = false, extended = false, children,
}: BookingWindow & {
  serviceId: string;
  barberId?: string;
  date: string;
  selectedTime?: AvailabilitySlot;
  onDateChange: (value: string) => void;
  onTimeChange: (value: AvailabilitySlot | undefined) => void;
  refreshKey?: number;
  showDateInput?: boolean;
  extended?: boolean;
  children?: (slot?: AvailabilitySlot) => ReactNode;
}) {
  const [mode, setMode] = useState<Mode>("month");
  const [view, setView] = useState("");
  const [anchor, setAnchor] = useState("");
  const [revision, setRevision] = useState(0);
  const timesHeading = useRef<HTMLHeadingElement>(null);
  const month = view || (date || today).slice(0, 7);
  const week = startOfWeek(anchor || date || today);
  const period = mode === "week" ? { week } : { month };
  const range = useApi<AvailabilityMonth>(mode === "day" ? null : calendarUrl(serviceId, barberId, period), revision + refreshKey, true);
  const selectedDate = mode === "day" ? (date || today) : date;
  const dayQuery = useApi<AvailabilityTimes>(selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)
    ? calendarUrl(serviceId, barberId, { date: selectedDate }) : null, revision + refreshKey, true);
  const min = dayQuery.data?.today ?? range.data?.today ?? today;
  const max = dayQuery.data?.lastDate ?? range.data?.lastDate ?? lastDate;
  const dateInWindow = selectedDate >= min && selectedDate <= max;
  const slots = dateInWindow ? dayQuery.data?.slots : undefined;
  const found = slots?.find((slot) => slot.value === selectedTime?.value && slot.barberIds.includes(selectedTime.barberId));
  const validSelection = found && selectedTime ? { ...found, barberId: selectedTime.barberId } : undefined;
  const days = new Map(range.data?.days.map((day) => [day.date, day]));
  const loadingPeriod = range.loading && !range.data;
  const firstOpenDay = !selectedDate && range.data?.days.find(({ status }) => status === "available");

  useEffect(() => {
    function refresh() {
      if (document.visibilityState === "visible") setRevision((current) => current + 1);
    }
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  useEffect(() => {
    if (selectedTime && (!dateInWindow || (dayQuery.data && !found))) onTimeChange(undefined);
  }, [dateInWindow, dayQuery.data, found, onTimeChange, selectedTime]);

  function retry() { setRevision((current) => current + 1); }

  function changeMode(next: Mode) {
    if (next === mode) return;
    const relevant = mode === "month" && month !== (date || min).slice(0, 7)
      ? (month + "-01" < min ? min : month + "-01")
      : date || anchor || min;
    setMode(next);
    setAnchor(relevant);
    setView(relevant.slice(0, 7));
    if (next === "day" && relevant !== date) onDateChange(relevant);
  }

  function changeDate(value: string) {
    if (value) setAnchor(value);
    onDateChange(value);
  }

  const previousWeek = addDays(week, -7);
  const nextWeek = addDays(week, 7);
  return <>
    {extended && <div className="calendar-toolbar" aria-label="Vistas del calendario">
      <div className="calendar-switch" role="group" aria-label="Vista">
        {(Object.keys(modes) as Mode[]).map((key) => <button key={key} type="button" aria-pressed={mode === key} onClick={() => changeMode(key)}>{modes[key]}</button>)}
      </div>
      <button type="button" className="btn-outline" onClick={() => { setView(min.slice(0, 7)); changeDate(min); }}>Hoy</button>
    </div>}
    <div className={"availability-layout" + (mode === "day" ? " availability-daily" : "")}>
      <div className="availability-month">
        {mode === "month" && <BookingDatePicker min={min} max={max} value={date} showInput={showDateInput}
          onChange={changeDate} availability={{ month, days, onMonthChange: setView, loading: loadingPeriod, showCounts: extended }} />}
        {mode === "week" && <div aria-label="Calendario semanal" role="group">
          <PeriodNav previous={() => setAnchor(previousWeek < min ? min : previousWeek)} next={() => setAnchor(nextWeek)}
            canPrevious={week > min} canNext={nextWeek <= max} name="semana">
            {dateLabel(week)} al {dateLabel(addDays(week, 6))}
          </PeriodNav>
          <div className="calendar-week" aria-busy={loadingPeriod || undefined}>
            {Array.from({ length: 7 }, (_, index) => {
              const current = addDays(week, index);
              const day = days.get(current);
              const description = current < min ? "Fecha pasada" : current > max ? "Fuera del periodo de reservación" : dayText(day);
              return <button type="button" key={current} aria-label={dateLabel(current) + ", " + description}
                aria-pressed={date === current} aria-current={current === min ? "date" : undefined}
                disabled={current < min || current > max || !day} onClick={() => changeDate(current)}>
                <span>{weekdays.format(dbDate(current))} <b>{Number(current.slice(-2))}</b></span>
                <small>{description}</small>
              </button>;
            })}
          </div>
        </div>}
        {mode === "day" && <div className="calendar-day-view" aria-label="Calendario diario" role="group">
          <PeriodNav previous={() => changeDate(addDays(selectedDate, -1))} next={() => changeDate(addDays(selectedDate, 1))}
            canPrevious={selectedDate > min} canNext={selectedDate < max} name="día">
            {dateLabel(selectedDate)}
          </PeriodNav>
          <label className="block text-sm font-semibold">Fecha de la cita
            <input type="date" className="input mt-1" min={min} max={max} value={selectedDate}
              onChange={(event) => { if (event.target.value >= min && event.target.value <= max) changeDate(event.target.value); }} />
          </label>
        </div>}
        {loadingPeriod && <p role="status" className="mt-2 text-sm text-muted">Consultando disponibilidad {mode === "week" ? "de la semana" : "del mes"}…</p>}
        {range.error && <div role="alert" className="mt-2 text-sm text-danger">
          <p>{range.error}</p>
          <button type="button" className="text-link" onClick={retry}>Volver a cargar el calendario</button>
        </div>}
        {range.data && <ul className="calendar-legend mt-3" aria-label="Indicadores del calendario">
          <li><i data-marker="today" /> Hoy</li>
          <li><i data-marker="available" /> Con cupo</li>
          {extended && <li><i data-marker="limited" /> Pocos horarios</li>}
          <li><i data-marker="full" /> Sin cupo</li>
          <li><i data-marker="closed" /> Cerrado</li>
          <li><i data-marker="unavailable" /> Sin horario</li>
        </ul>}
      </div>
      <div className="availability-times">
        <div className="flex items-center gap-2">
          <FiClock aria-hidden="true" />
          <h3 ref={timesHeading} tabIndex={-1} className="text-lg font-semibold">Horarios</h3>
        </div>
        <div className="mt-2 text-sm text-muted">
          {dateInWindow && <p className="mb-3 font-medium capitalize-first">{dateLabel(selectedDate)}</p>}
          {firstOpenDay ? <div className="mt-3">
            <p>Primera fecha con cupo en {mode === "week" ? "esta semana" : "este mes"}</p>
            <p className="capitalize-first mt-1 text-xl font-semibold text-foreground">{dateLabel(firstOpenDay.date)}</p>
            <button type="button" className="text-link mt-1 text-foreground" onClick={() => {
              changeDate(firstOpenDay.date);
              requestAnimationFrame(() => timesHeading.current?.focus());
            }}>Ver horarios de ese día <FiArrowRight aria-hidden="true" /></button>
          </div> : !selectedDate && range.data && <p>No hay horarios disponibles en el periodo mostrado.</p>}
          {selectedDate && !dateInWindow && <p>Elige una fecha dentro del periodo de reservación.</p>}
          {dateInWindow && dayQuery.loading && !dayQuery.data && <p role="status">Cargando horarios…</p>}
          {dayQuery.error && <div role="alert" className="text-danger">
            <p>{dayQuery.error}</p>
            <button type="button" className="text-link" onClick={retry}>Volver a cargar horarios</button>
          </div>}
          {dateInWindow && dayQuery.data && !slots?.length && <p role="status">{emptyMessages[dayQuery.data.status]}</p>}
        </div>
        {!!slots?.length && <>
          <p role="status" className="sr-only">{slots.length === 1 ? "1 horario disponible" : slots.length + " horarios disponibles"}</p>
          <TimeSlotSelector slots={slots} selectedTime={validSelection?.value} onSelect={onTimeChange} showLabel={false} />
        </>}
        {children?.(validSelection)}
      </div>
    </div>
  </>;
}

function dayText(day?: AvailabilityDay) {
  if (!day) return "Por consultar";
  if (day.count) return day.count === 1 ? "1 horario" : day.count + " horarios";
  return { available: "Con cupo", full: "Sin cupo", closed: "Cerrado", unavailable: "Sin horario" }[day.status];
}

function PeriodNav({ previous, next, canPrevious, canNext, name, children }: {
  previous: () => void; next: () => void; canPrevious: boolean; canNext: boolean; name: string; children: ReactNode;
}) {
  return <div className="period-navigation">
    <button className="calendar-nav" type="button" aria-label={name === "semana" ? "Semana anterior" : "Día anterior"} disabled={!canPrevious} onClick={previous}>
      <FiChevronLeft aria-hidden="true" />
    </button>
    <p aria-live="polite" className="text-center text-sm font-semibold first-letter:uppercase">{children}</p>
    <button className="calendar-nav" type="button" aria-label={name === "semana" ? "Semana siguiente" : "Día siguiente"} disabled={!canNext} onClick={next}>
      <FiChevronRight aria-hidden="true" />
    </button>
  </div>;
}

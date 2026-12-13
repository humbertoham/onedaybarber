"use client";

import type { Interval, WeeklyHours } from "@/lib/scheduling";

const weekdays = [
  [1, "Lunes"], [2, "Martes"], [3, "Miércoles"], [4, "Jueves"], [5, "Viernes"], [6, "Sábado"], [0, "Domingo"],
] as const;

export function HoursEditor({ value, onChange }: { value: Interval[]; onChange: (value: Interval[]) => void }) {
  function update(index: number, patch: Partial<Interval>) {
    onChange(value.map((range, i) => i === index ? { ...range, ...patch } : range));
  }
  return <div className="space-y-2">
    {value.map((range, index) => <div key={index} className="grid grid-cols-2 items-end gap-2 sm:flex">
      <label className="min-w-0 text-xs font-semibold">Desde
        <input type="time" className="input mt-1" value={range.start} required onChange={(event) => update(index, { start: event.target.value })} />
      </label>
      <label className="min-w-0 text-xs font-semibold">Hasta
        <input type="text" inputMode="numeric" pattern="([01][0-9]|2[0-3]):[0-5][0-9]|24:00" placeholder="20:00" maxLength={5} className="input mt-1"
          value={range.end} required onChange={(event) => update(index, { end: event.target.value })} />
      </label>
      <button type="button" className="btn-outline" onClick={() => onChange(value.filter((_, i) => i !== index))}>Quitar tramo</button>
    </div>)}
    {value.length === 0 && <p className="text-sm text-neutral-600">Sin atención</p>}
    <button type="button" className="btn-outline" disabled={value.length >= 12}
      onClick={() => onChange([...value, { start: value.length ? "16:00" : "11:00", end: "20:00" }])}>Añadir tramo</button>
  </div>;
}

export function WeeklyHoursEditor({ value, onChange }: { value: WeeklyHours; onChange: (value: WeeklyHours) => void }) {
  return <div className="grid gap-3 sm:grid-cols-2">
    {weekdays.map(([day, name]) => <fieldset key={day} className="min-w-0 rounded-sm border border-border p-3">
      <legend className="px-1 font-bold">{name}</legend>
      <HoursEditor value={value.filter((entry) => entry.day === day)}
        onChange={(hours) => onChange([...value.filter((entry) => entry.day !== day), ...hours.map((range) => ({ day, ...range }))])} />
    </fieldset>)}
  </div>;
}

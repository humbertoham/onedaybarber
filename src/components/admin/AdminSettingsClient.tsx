"use client";

import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { sendJson } from "@/lib/client-api";
import type { WeeklyHours } from "@/lib/scheduling";
import { AdminError, AdminField } from "./AdminFeedback";
import AdminBusinessClosures from "./AdminBusinessClosures";
import { WeeklyHoursEditor } from "./HoursEditor";

type Settings = {
  name: string; phone: string; address: string; whatsappNumber: string | null; instagramUrl: string | null; facebookUrl: string | null; bookingDays: number; cancellationHours: number; weeklyHours: WeeklyHours;
  onlineBookingEnabled: boolean; bookingReviewRequired: boolean; demoEnvironment: boolean;
};

export default function AdminSettingsClient() {
  const settings = useApi<{ item: Settings }>("/api/admin/settings");
  if (settings.error) return <AdminError error={settings.error} />;
  if (!settings.data) return <p role="status">Cargando ajustes…</p>;
  return <div className="space-y-4"><SettingsForm item={settings.data.item} /><AdminBusinessClosures /></div>;
}

function SettingsForm({ item }: { item: Settings }) {
  const [form, setForm] = useState(item);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [approveBooking, setApproveBooking] = useState(false);

  return <form className="space-y-4 rounded-sm border border-border bg-white p-4" onSubmit={async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(undefined);
    setNotice("");
    try {
      const saved = await sendJson<{ item: Settings }>("/api/admin/settings", "PATCH", { ...form, approveBooking });
      setForm(saved.item);
      setApproveBooking(false);
      setNotice("Ajustes guardados.");
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }}>
    <AdminError error={error} />
    {notice && <p role="status" className="rounded-sm bg-emerald-50 p-3 text-emerald-900">{notice}</p>}
    <fieldset className="space-y-2 rounded-sm border border-border p-3">
      <legend className="px-1 text-sm font-semibold">Reservaciones en línea</legend>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.onlineBookingEnabled}
        onChange={(event) => { setForm({ ...form, onlineBookingEnabled: event.target.checked }); setApproveBooking(false); }} /> Abrir agenda en línea</label>
      {form.bookingReviewRequired && <p className="text-sm text-muted">{form.demoEnvironment
        ? "La agenda de demostración acepta citas de prueba. Para abrir una agenda real, revisa los servicios, el personal, los horarios y las fotos."
        : "Revisa los precios, el personal y los horarios. Aprueba o desactiva los servicios y los perfiles de ejemplo antes de abrir la agenda real."}</p>}
      {form.bookingReviewRequired && form.onlineBookingEnabled && <label className="flex gap-2 text-sm">
        <input type="checkbox" checked={approveBooking} onChange={(event) => setApproveBooking(event.target.checked)} />
        Revisé la configuración y autorizo aceptar reservaciones reales.
      </label>}
      <p className="text-sm text-muted">Zona horaria · Chihuahua (America/Chihuahua)</p>
    </fieldset>
    <div className="grid gap-3 sm:grid-cols-2">
      <AdminField label="Nombre de la barbería"><input className="input mt-1" required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></AdminField>
      <AdminField label="Teléfono de contacto"><input className="input mt-1" type="tel" required maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></AdminField>
      <AdminField label="Dirección"><input className="input mt-1" required minLength={3} maxLength={300} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></AdminField>
      <AdminField label="Anticipación para reservar (días)"><input className="input mt-1" type="number" required min={1} max={180} value={form.bookingDays} onChange={(event) => setForm({ ...form, bookingDays: event.target.valueAsNumber })} /></AdminField>
      <AdminField label="Anticipación mínima para cancelar (horas)"><input className="input mt-1" type="number" required min={0} max={168} value={form.cancellationHours} onChange={(event) => setForm({ ...form, cancellationHours: event.target.valueAsNumber })} /></AdminField>
      <AdminField label="Número de WhatsApp"><input className="input mt-1" type="tel" maxLength={30} placeholder="Usa el teléfono de contacto"
        value={form.whatsappNumber ?? ""} onChange={(event) => setForm({ ...form, whatsappNumber: event.target.value || null })} /></AdminField>
      <AdminField label="Enlace de Instagram"><input className="input mt-1" type="url" maxLength={300}
        value={form.instagramUrl ?? ""} onChange={(event) => setForm({ ...form, instagramUrl: event.target.value || null })} /></AdminField>
      <AdminField label="Enlace de Facebook"><input className="input mt-1" type="url" maxLength={300}
        value={form.facebookUrl ?? ""} onChange={(event) => setForm({ ...form, facebookUrl: event.target.value || null })} /></AdminField>
    </div>
    <h2 className="font-display text-lg font-bold">Horario de la barbería</h2>
    <WeeklyHoursEditor value={form.weeklyHours} onChange={(weeklyHours) => setForm({ ...form, weeklyHours })} />
    <button className="btn-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar ajustes"}</button>
  </form>;
}

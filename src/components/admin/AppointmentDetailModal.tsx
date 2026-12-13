"use client";

import { useCallback, useRef, useState } from "react";
import Modal from "@/components/ui/Modal";
import { ApiError, sendJson } from "@/lib/client-api";
import { useApi } from "@/lib/use-api";
import type { Appointment, Barber, Service, TimeSlot } from "@/lib/types";
import { dateLabel, paymentLabels, statusLabels } from "@/lib/display";
import { instant } from "@/lib/scheduling";
import { formatMXNFromCents, getTodayInputValue } from "@/lib/utils";
import { AdminError, AdminField } from "./AdminFeedback";
import { acceptsService } from "@/lib/booking-publication";

export type Editor = { item: Appointment } | { date: string; barberId: string; time: string };

const actions = {
  confirm: "Confirmar cita", cancel: "Cancelar cita", complete: "Marcar completada", noShow: "Marcar inasistencia", pay: "Registrar pago en efectivo",
};

export default function AppointmentDetailModal({ editor, barbers, services, onClose, onSaved }: {
  editor: Editor; barbers: Barber[]; services: Service[];
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const row = "item" in editor ? editor.item : undefined;
  const [mode, setMode] = useState<"details" | "reschedule" | "create">(row ? "details" : "create");
  const [customer, setCustomer] = useState(row?.customer ?? { fullName: "", phone: "" });
  const [date, setDate] = useState("date" in editor ? editor.date : editor.item.date);
  const [barberId, setBarberId] = useState("barberId" in editor ? editor.barberId : editor.item.barber.id);
  const [serviceId, setServiceId] = useState(() => {
    const initialBarber = barbers.find(({ id }) => id === barberId);
    return row?.service.id ?? services.find((item) => item.isActive && (!initialBarber || acceptsService(initialBarber, item.id)))?.id ?? "";
  });
  const [time, setTime] = useState("time" in editor ? editor.time : editor.item.startTime);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [managementUrl, setManagementUrl] = useState("");
  const [revision, refresh] = useState(0);
  const inFlight = useRef(false);
  const requestKey = useRef<string | null>(null);
  const close = useCallback(() => { if (!inFlight.current) onClose(); }, [onClose]);
  const query = new URLSearchParams({ barberId, serviceId, date, ...(row ? { ignoreId: row.id } : {}) });
  const slots = useApi<{ items: TimeSlot[] }>(
    mode !== "details" && barberId && serviceId && date ? "/api/admin/appointments/availability?" + query : null, revision,
  );

  async function save(input: unknown, message: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await sendJson(row ? "/api/admin/appointments/" + row.id : "/api/admin/appointments", row ? "PATCH" : "POST", input);
      onSaved(message);
    } catch (failure) {
      setError(failure);
      if (failure instanceof ApiError && failure.code === "SLOT_UNAVAILABLE") {
        setTime("");
        refresh((value) => value + 1);
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function generateLink(id: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const result = await sendJson<{ url: string }>("/api/admin/appointments/" + id + "/cancellation-link", "POST", {});
      setManagementUrl(result.url);
    } catch (failure) { setError(failure); }
    finally { inFlight.current = false; setBusy(false); }
  }

  const confirmed = row?.status === "CONFIRMED";
  const pending = row?.status === "PENDING" || row?.status === "PENDING_PAYMENT";
  const paid = row?.paymentStatus === "PAID";
  const today = getTodayInputValue();
  const started = row ? instant(row.date, row.startTime) <= new Date() : false;
  const actionNames: Array<keyof typeof actions> = [
    ...(row?.status === "PENDING" && row.paymentMethod === "CASH" ? ["confirm" as const] : []),
    ...((confirmed || pending) && !paid ? ["cancel" as const] : []),
    ...(confirmed && started ? (paid ? ["complete" as const] : ["complete" as const, "noShow" as const]) : []),
    ...((confirmed || row?.status === "COMPLETED") && row.paymentMethod === "CASH" && row.paymentStatus === "UNPAID" ? ["pay" as const] : []),
  ];

  return <Modal open title={row ? row.customer.fullName : "Nueva reservación"} onClose={close} closeDisabled={busy}>
    {row && <dl className="mb-5 grid gap-2 rounded-sm bg-cream p-3 text-sm">
      <div><dt className="font-bold">Referencia</dt><dd className="break-all">{row.id}</dd></div>
      <div>{row.service.name} · {row.barber.name}</div>
      <div>{dateLabel(row.date)} · {row.startTime}–{row.endTime}</div>
      <div>{statusLabels[row.status]} · {paymentLabels[row.paymentStatus]} · {formatMXNFromCents(row.priceCents)} MXN</div>
      {row.notes && <div className="break-words">{row.notes}</div>}
      <div>Teléfono {row.customer.phone}</div>
    </dl>}
    <AdminError error={error ?? slots.error} />
    <form className="mt-3 space-y-3" onSubmit={(event) => {
      event.preventDefault();
      if (mode === "details") void save({ action: "customer", customer }, "Datos actualizados.");
      else if (mode === "reschedule") void save({ action: "reschedule", barberId, date, time }, "Cita reprogramada.");
      else {
        requestKey.current ??= crypto.randomUUID();
        void save({ barberId, serviceId, date, time, customer, requestKey: requestKey.current }, "Reservación confirmada.");
      }
    }}>
      {(mode === "create" || (mode === "details" && (confirmed || row?.status === "PENDING"))) && <>
        <AdminField label="Nombre"><input className="input mt-1" required minLength={2} maxLength={100} value={customer.fullName}
          onChange={(event) => setCustomer({ ...customer, fullName: event.target.value })} /></AdminField>
        <AdminField label="Teléfono"><input className="input mt-1" required type="tel" value={customer.phone}
          onChange={(event) => setCustomer({ ...customer, phone: event.target.value })} /></AdminField>
      </>}
      {mode !== "details" && <>
        {mode === "create" && <AdminField label="Servicio"><select className="input mt-1" required value={serviceId}
          onChange={(event) => {
            const next = event.target.value;
            setServiceId(next);
            if (!barbers.some((barber) => barber.id === barberId && acceptsService(barber, next))) setBarberId("");
            setTime("");
          }}>
          <option value="">Selecciona un servicio</option>{services.filter((item) => item.isActive).map((item) =>
            <option key={item.id} value={item.id}>{item.name} · {formatMXNFromCents(item.priceCents)}</option>)}
        </select></AdminField>}
        <AdminField label="Barbero"><select className="input mt-1" required value={barberId}
          onChange={(event) => { setBarberId(event.target.value); setTime(""); }}>
          <option value="">Selecciona un barbero</option>{barbers.filter((item) => item.isActive && (!serviceId || acceptsService(item, serviceId))).map((item) =>
            <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></AdminField>
        <AdminField label="Fecha"><input className="input mt-1" type="date" min={today} required value={date}
          onChange={(event) => { setDate(event.target.value); setTime(""); }} /></AdminField>
        <AdminField label="Horario"><select className="input mt-1" required value={time} onChange={(event) => setTime(event.target.value)}>
          <option value="">{slots.loading ? "Cargando horarios…" : "Selecciona un horario"}</option>
          {slots.data?.items.map((slot) => <option key={slot.id} value={slot.value}>{slot.label}</option>)}
        </select></AdminField>
        {slots.data?.items.length === 0 && <p role="status" className="text-sm">No hay horarios disponibles para esa selección.</p>}
      </>}
      {mode !== "details" && <button className="btn-primary" disabled={busy || !slots.data?.items.some((slot) => slot.value === time)}>
        {busy ? "Guardando…" : mode === "create" ? "Confirmar reservación" : "Guardar nuevo horario"}
      </button>}
      {mode === "details" && (confirmed || row?.status === "PENDING") &&
        <button className="btn-outline" disabled={busy || (row.customer.fullName === customer.fullName && row.customer.phone === customer.phone)}>Guardar datos</button>}
    </form>
    {row && mode === "reschedule" && <button type="button" disabled={busy} onClick={() => setMode("details")} className="btn-outline mt-3">Volver al detalle</button>}
    {row && confirmed && !started && mode === "details" && <div className="mt-4 space-y-2">
      <button type="button" className="btn-outline" disabled={busy} onClick={() => void generateLink(row.id)}>Generar enlace para el cliente</button>
      {managementUrl && <AdminField label="Enlace privado"><input className="input mt-1" readOnly value={managementUrl}
        onFocus={(event) => event.currentTarget.select()} /></AdminField>}
    </div>}
    {row && mode === "details" && <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
      {confirmed && <button type="button" disabled={busy} onClick={() => setMode("reschedule")} className="btn-outline">Reprogramar</button>}
      {actionNames.map((action) => <button key={action} type="button" className="btn-outline" disabled={busy} onClick={() => {
        if (window.confirm(actions[action] + " ¿Confirmas el cambio?")) void save({ action }, actions[action] + ": cambio guardado.");
      }}>{actions[action]}</button>)}
    </div>}
  </Modal>;
}

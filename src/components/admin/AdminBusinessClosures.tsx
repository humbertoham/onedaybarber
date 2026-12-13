"use client";

import { useState } from "react";
import { requestJson, sendJson } from "@/lib/client-api";
import { useApi } from "@/lib/use-api";
import { dateLabel } from "@/lib/display";
import { getTodayInputValue } from "@/lib/utils";
import { AdminError, AdminField } from "./AdminFeedback";

const endpoint = "/api/admin/settings/closures";

export default function AdminBusinessClosures() {
  const today = getTodayInputValue();
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const closures = useApi<{ items: Array<{ date: string; reason: string | null }> }>(endpoint, revision);

  async function mutate(reopen?: string) {
    if (busy || (reopen && !window.confirm("¿Reabrir esta fecha?"))) return;
    setBusy(true);
    setError(undefined);
    setNotice("");
    try {
      if (reopen) await requestJson(endpoint + "?" + new URLSearchParams({ date: reopen }), { method: "DELETE" });
      else await sendJson(endpoint, "POST", { date, reason });
      setNotice(reopen ? "Fecha reabierta." : "Fecha cerrada.");
      setRevision((value) => value + 1);
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }

  return <section className="space-y-4 rounded-sm border border-border bg-white p-4">
    <h2 className="font-display text-lg font-bold">Festivos y cierres generales</h2>
    <AdminError error={error ?? closures.error} />
    {notice && <p role="status">{notice}</p>}
    <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void mutate(); }}>
      <AdminField label="Fecha de cierre"><input className="input mt-1" type="date" min={today} value={date} required
        onChange={(event) => setDate(event.target.value)} /></AdminField>
      <AdminField label="Motivo del cierre"><input className="input mt-1" value={reason} maxLength={200}
        onChange={(event) => setReason(event.target.value)} /></AdminField>
      <button className="btn-primary" disabled={busy}>Cerrar fecha</button>
    </form>
    {closures.loading && <p role="status">Cargando cierres…</p>}
    {closures.data?.items.length === 0 && <p>No hay cierres programados.</p>}
    <ul className="space-y-2">{closures.data?.items.map((entry) => <li key={entry.date} className="flex flex-wrap items-center gap-2">
      <span className="grow">{dateLabel(entry.date)} {entry.reason && "· " + entry.reason}</span>
      <button type="button" className="btn-outline" disabled={busy} onClick={() => void mutate(entry.date)}>Reabrir fecha</button>
    </li>)}</ul>
  </section>;
}

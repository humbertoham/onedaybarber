"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sendJson } from "@/lib/client-api";

export default function CancelAppointmentClient({ token, deadline }: { token: string; deadline: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    if (busy || !window.confirm("¿Confirmas que quieres cancelar esta cita?")) return;
    setBusy(true);
    setError("");
    try {
      await sendJson("/api/appointments/cancel", "POST", { token });
      setDone(true);
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo cancelar la cita.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="mt-5 border-t border-border pt-4">
    {done ? <p role="status" className="text-sm font-semibold text-danger">Tu cita se canceló.</p> : <>
      <p className="mb-3 text-sm text-muted">Puedes cancelar hasta el {deadline}.</p>
      {error && <p role="alert" className="mb-3 text-danger">{error}</p>}
      <button type="button" className="btn-outline text-danger" onClick={cancel} disabled={busy}>{busy ? "Cancelando…" : "Cancelar cita"}</button>
    </>}
  </div>;
}

"use client";

import { useEffect, useState } from "react";
import BarberAvatar from "@/components/ui/BarberAvatar";
import { requestJson, sendJson } from "@/lib/client-api";
import { useApi } from "@/lib/use-api";
import type { Barber, Service } from "@/lib/types";
import { AdminError, AdminField } from "./AdminFeedback";
import AdminBarberSchedule from "./AdminBarberSchedule";

type Editor = { barber: Barber | null; section: "profile" | "schedule" };

export default function AdminBarbersClient() {
  const [edit, setEdit] = useState<Editor>();
  const [revision, refresh] = useState(0);
  const [success, setSuccess] = useState("");
  const list = useApi<{ items: Barber[] }>("/api/admin/barbers", revision);
  const services = useApi<{ items: Service[] }>("/api/admin/services");
  return <div className="space-y-4">
    <button className="btn-primary" onClick={() => setEdit({ barber: null, section: "profile" })}>Nuevo barbero</button>
    <AdminError error={list.error ?? services.error} />
    {list.loading && <p role="status">Cargando barberos…</p>}
    {success && <p role="status" className="rounded-sm bg-emerald-50 p-3 text-emerald-900">{success}</p>}
    {list.data?.items.length === 0 && <p role="status">Todavía no hay barberos.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {list.data?.items.map((barber) => <article className="min-w-0 rounded-sm border border-border bg-white p-4" key={barber.id}>
        <div className="flex items-center gap-3"><BarberAvatar name={barber.name} imageUrl={barber.imageUrl} className="h-14 w-14" />
          <div className="min-w-0"><h3 className="break-words font-bold">{barber.name}</h3><p className="text-sm">
            {barber.isActive ? "Activo" : "Inactivo"}{barber.isDemo && " · Perfil de ejemplo"}
          </p></div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-outline" onClick={() => setEdit({ barber, section: "profile" })}>Editar perfil</button>
          <button className="btn-outline" onClick={() => setEdit({ barber, section: "schedule" })}>Horarios</button>
        </div>
      </article>)}
    </div>
    {edit && <section className="space-y-4 rounded-sm border border-border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{edit.section === "schedule" ? "Horarios de " + edit.barber?.name : edit.barber ? "Editar " + edit.barber.name : "Crear barbero"}</h2>
        <button className="btn-outline" onClick={() => setEdit(undefined)}>Cerrar edición</button>
      </div>
      {edit.section === "schedule" && edit.barber ? <AdminBarberSchedule key={edit.barber.id} id={edit.barber.id} /> :
        <BarberForm key={edit.barber?.id ?? "new"} barber={edit.barber} services={services.data?.items} onDelete={(message) => {
          setEdit(undefined);
          setSuccess(message);
          refresh((value) => value + 1);
        }} onSave={(barber, message, complete) => {
          setSuccess(message);
          setEdit(complete ? undefined : { barber, section: "profile" });
          refresh((value) => value + 1);
        }} />}
    </section>}
  </div>;
}

function BarberForm({ barber, services, onSave, onDelete }: {
  barber: Barber | null; services?: Service[]; onSave: (barber: Barber, message: string, complete: boolean) => void; onDelete: (message: string) => void;
}) {
  const [form, setForm] = useState({ name: barber?.name ?? "", bio: barber?.bio ?? "",
    specialties: barber?.specialties.join(", ") ?? "", isActive: barber?.isActive ?? true, isBookable: barber?.isBookable ?? true,
    displayOrder: barber?.displayOrder ?? 0, serviceIds: barber?.serviceIds ?? null, approveDemo: false });
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function removeBarber() {
    if (!barber || busy || !window.confirm("¿Eliminar el perfil de este barbero?")) return;
    setBusy(true);
    setError(undefined);
    try {
      const { cleanupPending } = await requestJson<{ cleanupPending: boolean }>("/api/admin/barbers/" + barber.id, { method: "DELETE" });
      onDelete(cleanupPending ? "Perfil eliminado. La imagen quedó pendiente de retirar." : "Perfil eliminado.");
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || (barber?.isActive && !form.isActive && !window.confirm("¿Desactivar este barbero?"))) return;
    if (file && file.size > 3 * 1024 * 1024) { setError("La foto debe pesar menos de 3 MB."); return; }
    setError(undefined);
    setBusy(true);
    try {
      const url = "/api/admin/barbers";
      const { item } = await sendJson<{ item: Barber }>(barber ? url + "/" + barber.id : url, barber ? "PATCH" : "POST", {
        ...form, specialties: form.specialties.split(",").map((entry) => entry.trim()).filter(Boolean),
      });
      let image = { imageUrl: item.imageUrl, cleanupPending: false };
      try {
        const photoUrl = url + "/" + item.id + "/photo";
        if (file) {
          const body = new FormData();
          body.set("photo", file);
          image = await requestJson(photoUrl, { method: "POST", body });
        } else if (remove) image = await requestJson(photoUrl, { method: "DELETE" });
      } catch (failure) {
        onSave(item, "Perfil guardado. La foto sigue pendiente. " + (failure as Error).message, false);
        setError(failure);
        return;
      }
      onSave({ ...item, imageUrl: image.imageUrl }, image.cleanupPending ?
        "Perfil guardado. La imagen anterior quedó pendiente de limpieza en el almacenamiento." : "Perfil guardado.", true);
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }

  return <form onSubmit={submit} className="space-y-4">
    <AdminError error={error} />
    <div className="grid gap-3 sm:grid-cols-2">
      <AdminField label="Nombre"><input className="input mt-1" required minLength={2} maxLength={100} value={form.name}
        onChange={(event) => setForm({ ...form, name: event.target.value })} /></AdminField>
      <AdminField label="Especialidades (separadas por comas)"><input className="input mt-1" maxLength={600} value={form.specialties}
        onChange={(event) => setForm({ ...form, specialties: event.target.value })} /></AdminField>
    </div>
    <AdminField label="Descripción"><textarea className="input mt-1" maxLength={500} value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} /></AdminField>
    <AdminField label="Orden de aparición"><input className="input mt-1" type="number" min={0} max={10000} required
      value={form.displayOrder} onChange={(event) => setForm({ ...form, displayOrder: event.target.valueAsNumber })} /></AdminField>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} /> Mostrar perfil público</label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.isBookable} onChange={(event) => setForm({ ...form, isBookable: event.target.checked })} /> Aceptar reservaciones en línea</label>
    <fieldset className="space-y-2 rounded-sm border border-border p-3">
      <legend className="px-1 text-sm font-semibold">Servicios asignados</legend>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.serviceIds === null} disabled={!services}
        onChange={(event) => setForm({ ...form, serviceIds: event.target.checked ? null : [] })} /> Todos los servicios</label>
      {form.serviceIds !== null && services?.map(({ id, name }) => <label className="flex gap-2 text-sm" key={id}>
        <input type="checkbox" checked={form.serviceIds?.includes(id) ?? false} onChange={(event) => setForm((current) => ({
          ...current, serviceIds: event.target.checked ? [...(current.serviceIds ?? []), id] : (current.serviceIds ?? []).filter((selected) => selected !== id),
        }))} /> {name}
      </label>)}
    </fieldset>
    {barber?.isDemo && <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.approveDemo}
      onChange={(event) => setForm({ ...form, approveDemo: event.target.checked })} /> Confirmo que este perfil corresponde a personal de la barbería.</label>}
    <div className="flex flex-wrap items-center gap-3">
      <BarberAvatar name={form.name} imageUrl={remove ? null : preview || barber?.imageUrl} className="h-20 w-20" />
      <AdminField label="Foto de perfil"><input className="block max-w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp"
        onChange={(event) => { const selected = event.target.files?.[0]; setFile(selected); setPreview(selected ? URL.createObjectURL(selected) : ""); setRemove(false); }} /></AdminField>
      {barber?.imageUrl && !remove && <button type="button" className="btn-outline" onClick={() => {
        if (window.confirm("¿Quitar la foto actual al guardar el perfil?")) { setRemove(true); setFile(undefined); setPreview(""); }
      }}>Quitar foto</button>}
    </div>
    <div className="flex flex-wrap gap-2">
      <button className="btn-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar perfil"}</button>
      {barber && <button type="button" className="btn-outline text-danger" disabled={busy} onClick={removeBarber}>Eliminar perfil</button>}
    </div>
  </form>;
}

"use client";

import { useEffect, useState } from "react";
import type { Service } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import ServicePhoto from "@/components/ui/ServicePhoto";
import { requestJson, sendJson } from "@/lib/client-api";
import { formatMXNFromCents } from "@/lib/utils";
import { serviceCategories } from "@/lib/service-categories";
import { AdminError, AdminField } from "./AdminFeedback";

export default function AdminServicesClient() {
  const [revision, refresh] = useState(0);
  const list = useApi<{ items: Service[] }>("/api/admin/services", revision);
  const [edit, setEdit] = useState<Service | null>();
  const [success, setSuccess] = useState("");
  return <div className="space-y-4">
    <button className="btn-primary" onClick={() => setEdit(null)}>Nuevo servicio</button>
    <AdminError error={list.error} />
    {list.loading && <p role="status">Cargando servicios…</p>}
    {success && <p role="status" className="rounded-sm bg-emerald-50 p-3 text-emerald-900">{success}</p>}
    {list.data?.items.length === 0 && <p role="status">Todavía no hay servicios.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {list.data?.items.map((item) => <article key={item.id} className="min-w-0 rounded-sm border border-border bg-white p-4">
        <ServicePhoto url={item.imageUrl} alt="" className="mb-3 aspect-[3/2] max-h-48 w-full rounded-sm object-cover" />
        <h3 className="break-words text-lg font-bold">{item.name}</h3>
        <p className="break-words text-sm">{item.description}</p>
        <p className="my-2 text-sm">{formatMXNFromCents(item.priceCents)} MXN · {item.isActive ? "Publicado" : "Inactivo"}
          {item.category && " · " + item.category}{item.isDemo && " · Ejemplo"}</p>
        <button className="btn-outline" onClick={() => setEdit(item)}>Editar servicio</button>
      </article>)}
    </div>
    {edit !== undefined && <ServiceForm key={edit?.id ?? "new"} service={edit} categories={serviceCategories(list.data?.items ?? [])}
      onClose={() => setEdit(undefined)}
      onSave={(message) => { setEdit(undefined); setSuccess(message); refresh(revision + 1); }} />}
  </div>;
}

function ServiceForm({ service, categories, onSave, onClose }: {
  service: Service | null; categories: ReturnType<typeof serviceCategories>; onSave: (message: string) => void; onClose: () => void;
}) {
  const [saved, setSaved] = useState(service);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [form, setForm] = useState({ name: service?.name ?? "", description: service?.description ?? "", details: service?.details ?? "", category: service?.category ?? "",
    photoAlt: service?.photoAlt ?? "", price: service ? String(service.priceCents / 100) : "", isActive: service?.isActive ?? true,
    isBookable: service?.isBookable ?? true, displayOrder: service?.displayOrder ?? 0, approveDemo: false });
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function removeService() {
    if (!saved || busy || !window.confirm("¿Eliminar este servicio?")) return;
    setBusy(true);
    setError(undefined);
    try {
      const { cleanupPending } = await requestJson<{ cleanupPending: boolean }>("/api/admin/services/" + saved.id, { method: "DELETE" });
      onSave(cleanupPending ? "Servicio eliminado. La imagen quedó pendiente de retirar." : "Servicio eliminado.");
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || (saved?.isActive && !form.isActive && !window.confirm("¿Desactivar este servicio?"))) return;
    if (file && file.size > 3 * 1024 * 1024) { setError("La foto debe pesar hasta 3 MB."); return; }
    setError(undefined);
    setBusy(true);
    try {
      const { price, ...data } = form;
      const collection = "/api/admin/services";
      const { item } = await sendJson<{ item: Service }>(collection + (saved ? "/" + saved.id : ""), saved ? "PATCH" : "POST",
        { ...data, priceCents: Math.round(Number(price) * 100) });
      setSaved(item);
      const endpoint = collection + "/" + item.id + "/photo";
      try {
        let cleanupPending = false;
        if (file) {
          const body = new FormData();
          body.set("photo", file);
          ({ cleanupPending } = await requestJson<{ cleanupPending: boolean }>(endpoint, { method: "POST", body }));
        } else if (remove) {
          ({ cleanupPending } = await requestJson<{ cleanupPending: boolean }>(endpoint, { method: "DELETE" }));
        }
        onSave(cleanupPending ? "Servicio guardado. Quedó pendiente retirar la imagen anterior." : "Servicio guardado.");
      } catch (failure) {
        setError("Servicio guardado. No se pudo actualizar la foto. " + (failure as Error).message);
      }
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }
  return <form className="space-y-4 rounded-sm border border-border bg-white p-4" onSubmit={submit}>
    <h2 className="font-display text-xl font-bold">{service ? "Editar " + service.name : "Crear servicio"}</h2>
    <AdminError error={error} />
    <AdminField label="Nombre"><input className="input mt-1" minLength={2} maxLength={100} required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></AdminField>
    <AdminField label="Categoría"><input className="input mt-1" list="service-categories" maxLength={40} value={form.category}
      onChange={(event) => setForm({ ...form, category: event.target.value })} /></AdminField>
    <datalist id="service-categories">{categories.map(({ key, label }) => <option key={key} value={label} />)}</datalist>
    <AdminField label="Descripción corta"><textarea className="input mt-1" maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></AdminField>
    <AdminField label="Qué incluye"><textarea className="input mt-1" maxLength={1800} value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} /></AdminField>
    <AdminField label="Precio en pesos (MXN)"><input className="input mt-1" type="number" min="0" max="100000" step=".01" required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></AdminField>
    <AdminField label="Orden de aparición"><input className="input mt-1" type="number" min={0} max={10000}
      value={form.displayOrder} required onChange={(event) => setForm({ ...form, displayOrder: event.target.valueAsNumber })} /></AdminField>
    <div className="space-y-2">
      <ServicePhoto url={remove ? null : preview || saved?.imageUrl} alt="Vista previa" className="aspect-[3/2] max-w-56 rounded-sm object-cover" />
      <AdminField label="Foto del servicio"><input type="file" accept="image/jpeg,image/png,image/webp" className="block max-w-full"
        onChange={(event) => {
          const selected = event.target.files?.[0];
          setFile(selected);
          setPreview(selected ? URL.createObjectURL(selected) : "");
          setRemove(false);
        }} /></AdminField>
      <AdminField label="Texto alternativo de la foto"><input className="input mt-1" maxLength={180} value={form.photoAlt}
        onChange={(event) => setForm({ ...form, photoAlt: event.target.value })} /></AdminField>
      {saved?.imageUrl && !remove && <button type="button" className="btn-outline" onClick={() => {
        if (window.confirm("¿Quitar esta foto al guardar el servicio?")) { setRemove(true); setFile(undefined); setPreview(""); }
      }}>Quitar foto del servicio</button>}
    </div>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} /> Mostrar en el catálogo público</label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.isBookable} onChange={(event) => setForm({ ...form, isBookable: event.target.checked })} /> Disponible para reservar en línea</label>
    {saved?.isDemo && <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.approveDemo}
      onChange={(event) => setForm({ ...form, approveDemo: event.target.checked })} /> Revisé el precio y el contenido. Aprobar como servicio de la barbería.</label>}
    <div className="flex flex-wrap gap-2"><button className="btn-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar servicio"}</button>
      <button type="button" className="btn-outline" onClick={onClose} disabled={busy}>Cerrar edición</button>
      {saved && <button type="button" className="btn-outline text-danger" disabled={busy} onClick={removeService}>Eliminar servicio</button>}
    </div>
  </form>;
}

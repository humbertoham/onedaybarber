"use client";

import { useEffect, useState } from "react";
import { AdminError, AdminField } from "./AdminFeedback";
import ServicePhoto from "@/components/ui/ServicePhoto";
import { requestJson, sendJson } from "@/lib/client-api";
import type { HaircutStyle, Service } from "@/lib/types";
import { useApi } from "@/lib/use-api";

const endpoint = "/api/admin/haircuts";

export default function AdminHaircuts() {
  const [editing, setEditing] = useState<HaircutStyle | null>();
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const styles = useApi<{ items: HaircutStyle[] }>(endpoint, revision);
  const services = useApi<{ items: Service[] }>("/api/admin/services");

  return <div className="space-y-4">
    <button className="btn-primary" onClick={() => setEditing(null)} disabled={!services.data}>Nuevo estilo</button>
    <AdminError error={styles.error ?? services.error} />
    {styles.loading && <p role="status">Cargando estilos…</p>}
    {notice && <p role="status" className="rounded-sm bg-emerald-50 p-3 text-emerald-900">{notice}</p>}
    {editing !== undefined && services.data && <HaircutForm key={editing?.id ?? "new"} item={editing} services={services.data.items}
      onClose={() => setEditing(undefined)} onFinish={(message) => {
        setEditing(undefined);
        setNotice(message);
        setRevision((current) => current + 1);
      }} />}
    {styles.data?.items.length === 0 && <p>Todavía no hay estilos.</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {styles.data?.items.map((item) => <article key={item.id} className="min-w-0 rounded-sm border border-border bg-white p-4">
        <ServicePhoto url={item.imageUrl} className="mb-3 aspect-[3/2] w-full rounded-sm object-cover" />
        <h2 className="break-words text-lg font-bold">{item.name}</h2>
        <p className="my-2 text-sm">{item.isVisible ? "Publicado" : "Oculto"}{item.isDemo && " · Ejemplo"}</p>
        <button className="btn-outline" disabled={!services.data} onClick={() => setEditing(item)}>Editar estilo</button>
      </article>)}
    </div>
  </div>;
}

function HaircutForm({ item, services, onFinish, onClose }: {
  item: HaircutStyle | null; services: Service[]; onFinish: (message: string) => void; onClose: () => void;
}) {
  const [saved, setSaved] = useState(item);
  const [form, setForm] = useState({
    name: item?.name ?? "", description: item?.description ?? "", characteristics: item?.characteristics ?? "",
    displayOrder: item?.displayOrder ?? 0, isVisible: item?.isVisible ?? true, serviceId: item?.serviceId ?? "",
    photoAlt: item?.photoAlt ?? "", approveDemo: false,
  });
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (file && file.size > 3 * 1024 * 1024) { setError("La foto debe pesar hasta 3 MB."); return; }
    setBusy(true);
    setError(undefined);
    try {
      const { item: updated } = await sendJson<{ item: HaircutStyle }>(
        saved ? endpoint + "/" + saved.id : endpoint, saved ? "PATCH" : "POST", { ...form, serviceId: form.serviceId || null },
      );
      setSaved(updated);
      let cleanupPending = false;
      try {
        const photo = endpoint + "/" + updated.id + "/photo";
        if (file) {
          const body = new FormData();
          body.set("photo", file);
          ({ cleanupPending } = await requestJson<{ cleanupPending: boolean }>(photo, { method: "POST", body }));
        } else if (remove) {
          ({ cleanupPending } = await requestJson<{ cleanupPending: boolean }>(photo, { method: "DELETE" }));
        }
      } catch (failure) {
        setError("Estilo guardado. " + (failure as Error).message);
        return;
      }
      onFinish(cleanupPending ? "Estilo guardado. Quedó pendiente retirar la imagen anterior." : "Estilo guardado.");
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }

  async function deleteStyle() {
    if (!saved || busy || !window.confirm("¿Eliminar este estilo de corte?")) return;
    setBusy(true);
    setError(undefined);
    try {
      const { cleanupPending } = await requestJson<{ cleanupPending: boolean }>(endpoint + "/" + saved.id, { method: "DELETE" });
      onFinish(cleanupPending ? "Estilo eliminado. Quedó pendiente retirar la imagen." : "Estilo eliminado.");
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }

  return <form className="space-y-4 rounded-sm border border-border bg-white p-4" onSubmit={submit}>
    <h2 className="text-xl font-bold">{saved ? "Editar " + saved.name : "Crear estilo de corte"}</h2>
    <AdminError error={error} />
    <AdminField label="Nombre"><input className="input mt-1" required minLength={2} maxLength={100} value={form.name}
      onChange={(event) => setForm({ ...form, name: event.target.value })} /></AdminField>
    <AdminField label="Descripción corta"><textarea className="input mt-1" required minLength={2} maxLength={500} value={form.description}
      onChange={(event) => setForm({ ...form, description: event.target.value })} /></AdminField>
    <AdminField label="Características del corte"><textarea className="input mt-1" required minLength={2} maxLength={500} value={form.characteristics}
      onChange={(event) => setForm({ ...form, characteristics: event.target.value })} /></AdminField>
    <div className="grid gap-3 sm:grid-cols-2">
      <AdminField label="Servicio asociado"><select className="input mt-1" value={form.serviceId} onChange={(event) => setForm({ ...form, serviceId: event.target.value })}>
        <option value="">Sin servicio asociado</option>
        {services.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
      </select></AdminField>
      <AdminField label="Orden de aparición"><input className="input mt-1" required type="number" min={0} max={10000} value={form.displayOrder}
        onChange={(event) => setForm({ ...form, displayOrder: event.target.valueAsNumber })} /></AdminField>
    </div>
    <ServicePhoto url={remove ? null : preview || saved?.imageUrl} alt="Vista previa" className="aspect-[3/2] w-full max-w-56 rounded-sm object-cover" />
    <AdminField label="Foto del corte"><input className="mt-1 block max-w-full" type="file" accept="image/jpeg,image/png,image/webp"
      onChange={(event) => {
        const next = event.target.files?.[0];
        setFile(next);
        setPreview(next ? URL.createObjectURL(next) : "");
        setRemove(false);
      }} /></AdminField>
    <AdminField label="Texto alternativo de la foto"><input className="input mt-1" maxLength={180} value={form.photoAlt}
      onChange={(event) => setForm({ ...form, photoAlt: event.target.value })} /></AdminField>
    {saved?.imageUrl && !remove && <button type="button" className="btn-outline" onClick={() => {
      setRemove(true);
      setFile(undefined);
      setPreview("");
    }}>Quitar foto al guardar</button>}
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.isVisible}
      onChange={(event) => setForm({ ...form, isVisible: event.target.checked })} /> Mostrar en el catálogo público</label>
    {saved?.isDemo && <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.approveDemo}
      onChange={(event) => setForm({ ...form, approveDemo: event.target.checked })} /> Revisé el estilo. Aprobar para publicación.</label>}
    <div className="flex flex-wrap gap-2">
      <button className="btn-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar estilo"}</button>
      <button type="button" className="btn-outline" disabled={busy} onClick={onClose}>Cerrar edición</button>
      {saved && <button type="button" className="btn-outline text-danger" disabled={busy} onClick={deleteStyle}>Eliminar estilo</button>}
    </div>
  </form>;
}

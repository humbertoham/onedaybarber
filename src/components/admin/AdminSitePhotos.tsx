"use client";

import { useState, type FormEvent } from "react";
import { editorialPhotos, type SitePhotoEntry } from "@/data/editorialPhotos";
import { requestJson, sendJson } from "@/lib/client-api";
import { useApi } from "@/lib/use-api";
import ServicePhoto from "@/components/ui/ServicePhoto";
import { AdminError } from "./AdminFeedback";

export default function AdminSitePhotos() {
  const [revision, refresh] = useState(0);
  const state = useApi<{ items: SitePhotoEntry[] }>("/api/admin/photos", revision);
  const [selected, setSelected] = useState<string>();
  const [notice, setNotice] = useState("");
  const record = state.data?.items.find(({ id }) => id === selected) ?? state.data?.items[0];
  return <div className="space-y-4">
    {state.loading && !state.data && <p role="status">Cargando fotografías…</p>}
    {notice && <p role="status" className="text-success">{notice}</p>}
    <AdminError error={state.error} />
    {state.data && record && <>
      <label className="block max-w-md text-sm font-semibold">Espacio de fotografía
        <select className="input mt-1" value={record.id} onChange={(event) => { setSelected(event.target.value); setNotice(""); }}>
          {state.data.items.map(({ id }) => <option key={id} value={id}>{editorialPhotos[id].label}</option>)}
        </select>
      </label>
      <PhotoForm key={record.id} item={record} onSaved={() => { setNotice("Cambios guardados."); refresh((value) => value + 1); }} />
    </>}
  </div>;
}

function PhotoForm({ item, onSaved }: { item: SitePhotoEntry; onSaved: () => void }) {
  const [alt, setAlt] = useState(item.alt ?? "");
  const [visible, setVisible] = useState(item.isVisible);
  const [order, setOrder] = useState(item.displayOrder);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const endpoint = "/api/admin/photos/" + item.id;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const file = form.get("photo");
    setBusy(true);
    setError(undefined);
    try {
      if (file instanceof File && file.size) {
        if (alt.trim().length < 5) throw new Error("Describe la foto con al menos cinco caracteres.");
        await requestJson(endpoint, { method: "POST", body: form });
      }
      await sendJson(endpoint, "PATCH", { alt: alt.trim() || null, isVisible: visible, displayOrder: order });
      onSaved();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("¿Quitar esta fotografía del sitio?")) return;
    setBusy(true);
    setError(undefined);
    try {
      await sendJson(endpoint, "DELETE", {});
      onSaved();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={save} className="max-w-2xl space-y-4 border border-border bg-white p-4 sm:p-6">
    <AdminError error={error} />
    {item.imageUrl ? <ServicePhoto className="max-h-72 w-full object-contain" url={item.imageUrl} alt={item.alt ?? ""} />
      : <p className="text-sm text-muted">Este espacio usa la fotografía de referencia.</p>}
    <label className="block text-sm font-semibold">Foto JPEG, PNG o WebP de hasta 3 MB
      <input className="input mt-1" type="file" name="photo" accept="image/jpeg,image/png,image/webp" disabled={busy} />
    </label>
    <label className="block text-sm font-semibold">Descripción de la foto
      <input className="input mt-1" name="alt" value={alt} maxLength={180} onChange={(event) => setAlt(event.target.value)} />
    </label>
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />
      {item.id.startsWith("gallery-") ? "Mostrar espacio en la galería" : "Mostrar foto propia si está disponible"}
    </label>
    {item.id.startsWith("gallery-") && <label className="block text-sm font-semibold">Orden en la galería
      <input className="input mt-1 max-w-32" type="number" min={0} max={100} required value={order} onChange={(event) => setOrder(event.target.valueAsNumber)} />
    </label>}
    <div className="flex flex-wrap gap-2">
      <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar fotografía"}</button>
      {item.imageUrl && <button type="button" className="btn-outline" onClick={remove} disabled={busy}>Quitar foto propia</button>}
    </div>
  </form>;
}

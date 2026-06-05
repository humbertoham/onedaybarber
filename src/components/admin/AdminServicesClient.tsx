"use client";

import { FormEvent, useEffect, useState } from "react";
import { FiAlertTriangle, FiCheckCircle, FiClock, FiDollarSign } from "react-icons/fi";
import type { Service } from "@/lib/types";
import { formatDuration, formatMXNFromCents } from "@/lib/utils";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import StatusBadge from "@/components/ui/StatusBadge";

type ListResponse<T> = { items: T[] };

type ServiceForm = {
  name: string;
  description: string;
  durationMinutes: string;
  priceMx: string;
  isActive: boolean;
};

const initialForm: ServiceForm = {
  name: "",
  description: "",
  durationMinutes: "45",
  priceMx: "0",
  isActive: true,
};

async function responseError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as
    | { error?: string; message?: string }
    | null;
  return data?.message ?? data?.error ?? fallback;
}

function serviceToForm(service: Service): ServiceForm {
  return {
    name: service.name,
    description: service.description ?? "",
    durationMinutes: String(service.durationMinutes),
    priceMx: String(service.priceCents / 100),
    isActive: service.isActive,
  };
}

function toPayload(form: ServiceForm) {
  return {
    name: form.name,
    description: form.description,
    durationMinutes: Number(form.durationMinutes),
    priceCents: Math.round(Number(form.priceMx) * 100),
    isActive: form.isActive,
  };
}

export function AdminServicesClient() {
  const [services, setServices] = useState<Service[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ServiceForm>>({});
  const [form, setForm] = useState<ServiceForm>(initialForm);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/services", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudieron cargar los servicios."));
      }
      const data = (await res.json()) as ListResponse<Service>;
      setServices(data.items);
      setDrafts(
        Object.fromEntries(data.items.map((service) => [service.id, serviceToForm(service)]))
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Error al cargar servicios.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingId("new");
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(form)),
      });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudo crear el servicio."));
      }
      setSuccess("Servicio creado correctamente.");
      setForm(initialForm);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Error al guardar.");
    } finally {
      setSavingId(null);
    }
  }

  async function updateService(id: string, patch?: Partial<ServiceForm>) {
    const draft = { ...drafts[id], ...patch };
    setSavingId(id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/admin/services/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(draft)),
      });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudo actualizar el servicio."));
      }
      setSuccess("Servicio actualizado.");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Error al guardar.");
    } finally {
      setSavingId(null);
    }
  }

  function setDraft(id: string, patch: Partial<ServiceForm>) {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
          <FiAlertTriangle aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-700">
          <FiCheckCircle aria-hidden className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <SectionCard
        kicker="Nuevo servicio"
        title="Agregar servicio"
        description="Define un servicio para que los clientes puedan reservarlo."
      >
      <form onSubmit={createService}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <label className="grid gap-2 text-sm font-black text-neutral-950 xl:col-span-2">
            Nombre
            <input
              className="input"
              required
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              placeholder="Corte + barba"
            />
          </label>
          <label className="grid gap-2 text-sm font-black text-neutral-950">
            Duración (min)
            <input
              className="input"
              type="number"
              min="5"
              step="5"
              required
              value={form.durationMinutes}
              onChange={(event) =>
                setForm((current) => ({ ...current, durationMinutes: event.target.value }))
              }
            />
          </label>
          <label className="grid gap-2 text-sm font-black text-neutral-950">
            Precio (MXN)
            <input
              className="input"
              type="number"
              min="0"
              step="1"
              required
              value={form.priceMx}
              onChange={(event) =>
                setForm((current) => ({ ...current, priceMx: event.target.value }))
              }
            />
          </label>
          <label className="flex items-end gap-3 text-sm font-black text-neutral-950">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) =>
                setForm((current) => ({ ...current, isActive: event.target.checked }))
              }
            />
            Disponible para reservas
          </label>
          <label className="grid gap-2 text-sm font-black text-neutral-950 md:col-span-2 xl:col-span-5">
            Descripcion
            <textarea
              className="input min-h-24"
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({ ...current, description: event.target.value }))
              }
              placeholder="Describe el servicio con claridad para el cliente."
            />
          </label>
        </div>
        <button className="btn-primary mt-5" disabled={savingId === "new"}>
          {savingId === "new" ? "Guardando..." : "Crear servicio"}
        </button>
      </form>
      </SectionCard>

      {loading ? (
        <div role="status" className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-neutral-500">
          Cargando servicios…
        </div>
      ) : services.length === 0 ? (
        <EmptyState
          title="Aun no hay servicios"
          description="Crea el primer servicio para empezar a recibir reservas."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {services.map((service) => {
            const draft = drafts[service.id] ?? serviceToForm(service);
            return (
              <article key={service.id} className="rounded-3xl border border-stone-200/80 bg-white p-5 shadow-[0_22px_40px_-32px_rgba(23,23,23,0.35)] transition hover:shadow-[0_30px_50px_-32px_rgba(23,23,23,0.4)]">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-display text-xl font-bold text-neutral-950">{service.name}</h2>
                    <p className="mt-2 text-sm leading-6 text-neutral-600">
                      {service.description || "Sin descripción"}
                    </p>
                  </div>
                  <StatusBadge tone={service.isActive ? "success" : "neutral"}>
                    {service.isActive ? "Activo" : "Inactivo"}
                  </StatusBadge>
                </div>
                <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-stone-100 bg-cream/40 px-4 py-3 text-sm">
                  <span className="inline-flex items-center gap-2 font-bold text-neutral-700">
                    <FiClock aria-hidden className="text-brand-dark" />
                    {formatDuration(service.durationMinutes)}
                  </span>
                  <span className="inline-flex items-center gap-2 font-bold text-neutral-950">
                    <FiDollarSign aria-hidden className="text-brand-dark" />
                    {formatMXNFromCents(service.priceCents)}
                  </span>
                </div>

                <div className="mt-5 grid gap-3">
                  <label className="grid gap-2 text-sm font-black text-neutral-950">
                    Nombre
                    <input
                      className="input"
                      value={draft.name}
                      onChange={(event) => setDraft(service.id, { name: event.target.value })}
                    />
                  </label>
                  <label className="grid gap-2 text-sm font-black text-neutral-950">
                    Descripcion
                    <textarea
                      className="input min-h-20"
                      value={draft.description}
                      onChange={(event) =>
                        setDraft(service.id, { description: event.target.value })
                      }
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="grid gap-2 text-sm font-black text-neutral-950">
                      Duración (min)
                      <input
                        className="input"
                        type="number"
                        min="5"
                        step="5"
                        value={draft.durationMinutes}
                        onChange={(event) =>
                          setDraft(service.id, { durationMinutes: event.target.value })
                        }
                      />
                    </label>
                    <label className="grid gap-2 text-sm font-black text-neutral-950">
                      Precio (MXN)
                      <input
                        className="input"
                        type="number"
                        min="0"
                        step="1"
                        value={draft.priceMx}
                        onChange={(event) =>
                          setDraft(service.id, { priceMx: event.target.value })
                        }
                      />
                    </label>
                    <label className="flex items-end gap-3 text-sm font-black text-neutral-950">
                      <input
                        type="checkbox"
                        checked={draft.isActive}
                        onChange={(event) =>
                          setDraft(service.id, { isActive: event.target.checked })
                        }
                      />
                      Disponible
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={savingId === service.id}
                      onClick={() => updateService(service.id)}
                    >
                      {savingId === service.id ? "Guardando..." : "Guardar cambios"}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={savingId === service.id}
                      onClick={() =>
                        updateService(service.id, { isActive: !service.isActive })
                      }
                    >
                      {service.isActive ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* TODO Phase 6: connect services to advanced payment preferences, cancellation
          fees, barber-specific service rules, and audit history. */}
    </div>
  );
}

export default AdminServicesClient;

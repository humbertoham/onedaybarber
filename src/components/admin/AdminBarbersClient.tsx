"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiScissors,
  FiTrash2,
  FiUser,
} from "react-icons/fi";
import type { Barber } from "@/lib/types";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import InitialsAvatar from "@/components/ui/InitialsAvatar";
import SectionCard from "@/components/ui/SectionCard";
import StatusBadge from "@/components/ui/StatusBadge";

type ListResponse<T> = { items: T[] };

type BarberForm = {
  name: string;
  bio: string;
  specialties: string;
  isActive: boolean;
};

const initialForm: BarberForm = {
  name: "",
  bio: "",
  specialties: "",
  isActive: true,
};

async function responseError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as
    | { error?: string; message?: string }
    | null;
  return data?.message ?? data?.error ?? fallback;
}

function barberToForm(barber: Barber): BarberForm {
  return {
    name: barber.name,
    bio: barber.bio ?? "",
    specialties: barber.specialties.join(", "),
    isActive: barber.isActive,
  };
}

function toPayload(form: BarberForm) {
  return {
    name: form.name,
    bio: form.bio,
    specialties: form.specialties,
    isActive: form.isActive,
  };
}

export function AdminBarbersClient() {
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [drafts, setDrafts] = useState<Record<string, BarberForm>>({});
  const [form, setForm] = useState<BarberForm>(initialForm);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Barber | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/barbers", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudieron cargar los barberos."));
      }
      const data = (await res.json()) as ListResponse<Barber>;
      setBarbers(data.items);
      setDrafts(Object.fromEntries(data.items.map((barber) => [barber.id, barberToForm(barber)])));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Error al cargar barberos.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createBarber(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingId("new");
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/barbers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(form)),
      });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudo crear el barbero."));
      }
      setSuccess("Barbero creado correctamente.");
      setForm(initialForm);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Error al guardar.");
    } finally {
      setSavingId(null);
    }
  }

  async function updateBarber(id: string, patch?: Partial<BarberForm>) {
    const currentDraft = drafts[id];
    if (!currentDraft) {
      setError("No se encontro el barbero para editar.");
      return;
    }

    const draft = { ...currentDraft, ...patch };
    setSavingId(id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/admin/barbers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(draft)),
      });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudo actualizar el barbero."));
      }
      setSuccess(patch?.isActive === undefined ? "Barbero actualizado." : "Estado actualizado.");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Error al guardar.");
    } finally {
      setSavingId(null);
    }
  }

  async function deleteBarber(barber: Barber) {
    setSavingId(`delete:${barber.id}`);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/admin/barbers/${barber.id}`, { method: "DELETE" });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudo eliminar el barbero."));
      }
      setSuccess("Barbero eliminado.");
      await load();
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : "Error al eliminar.";
      setError(message);
      throw new Error(message);
    } finally {
      setSavingId(null);
    }
  }

  function setDraft(id: string, patch: Partial<BarberForm>) {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  }

  const activeCount = barbers.filter((barber) => barber.isActive).length;

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700"
        >
          <FiAlertTriangle aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-700"
        >
          <FiCheckCircle aria-hidden className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <SectionCard
        kicker="Nuevo barbero"
        title="Agregar barbero"
        description="Da de alta al equipo con los datos necesarios para operar la agenda. No se piden ni se guardan fotos."
      >
        <form onSubmit={createBarber} className="grid gap-5 lg:grid-cols-[auto_1fr]">
          <InitialsAvatar
            name={form.name || "ONE DAY"}
            decorative
            className="h-16 w-16 text-xl"
          />
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm font-black text-neutral-950">
              Nombre
              <input
                className="input"
                required
                autoComplete="name"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="Nombre del barbero"
              />
            </label>
            <label className="grid gap-2 text-sm font-black text-neutral-950">
              Especialidades
              <input
                className="input"
                value={form.specialties}
                onChange={(event) =>
                  setForm((current) => ({ ...current, specialties: event.target.value }))
                }
                placeholder="Fade, barba, clasico"
              />
            </label>
            <label className="flex items-end gap-3 text-sm font-black text-neutral-950">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--color-brand)]"
                checked={form.isActive}
                onChange={(event) =>
                  setForm((current) => ({ ...current, isActive: event.target.checked }))
                }
              />
              Disponible para reservas
            </label>
            <label className="grid gap-2 text-sm font-black text-neutral-950 md:col-span-2">
              Bio
              <textarea
                className="input min-h-24"
                value={form.bio}
                onChange={(event) =>
                  setForm((current) => ({ ...current, bio: event.target.value }))
                }
                placeholder="Trayectoria, estilo y trato con el cliente."
              />
            </label>
            <div className="md:col-span-2">
              <button className="btn-primary" disabled={savingId === "new"}>
                {savingId === "new" ? "Guardando..." : "Crear barbero"}
              </button>
            </div>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        kicker="Equipo"
        title="Barberos registrados"
        description={
          barbers.length
            ? `${activeCount} activos de ${barbers.length} registrados.`
            : "Crea el primer barbero para empezar a recibir reservas asignadas."
        }
      >
        {loading ? (
          <div
            role="status"
            className="rounded-2xl border border-stone-200 bg-cream/40 p-6 text-center text-sm font-semibold text-neutral-500"
          >
            Cargando barberos...
          </div>
        ) : barbers.length === 0 ? (
          <EmptyState
            icon={<FiUser aria-hidden />}
            title="Aun no hay barberos"
            description="Agrega un barbero activo para habilitar reservas."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {barbers.map((barber) => {
              const draft = drafts[barber.id] ?? barberToForm(barber);
              const busy = savingId === barber.id || savingId === `delete:${barber.id}`;
              const titleId = `barber-${barber.id}-title`;

              return (
                <article
                  key={barber.id}
                  aria-labelledby={titleId}
                  className="rounded-3xl border border-stone-200/80 bg-white p-5 shadow-[0_22px_40px_-32px_rgba(23,23,23,0.35)] transition hover:shadow-[0_30px_50px_-32px_rgba(23,23,23,0.4)]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <InitialsAvatar
                        name={barber.name}
                        decorative
                        className="h-12 w-12 text-base"
                      />
                      <div className="min-w-0">
                        <h2
                          id={titleId}
                          className="font-display text-xl font-bold text-neutral-950"
                        >
                          {barber.name}
                        </h2>
                        <p className="mt-1 text-sm font-bold text-brand-dark">
                          {barber.specialties.slice(0, 2).join(" - ") || "Barbero"}
                        </p>
                      </div>
                    </div>
                    <StatusBadge tone={barber.isActive ? "success" : "neutral"}>
                      {barber.isActive ? "Activo" : "Inactivo"}
                    </StatusBadge>
                  </div>

                  <p className="mt-4 text-sm leading-6 text-neutral-600">
                    {barber.bio || "Bio pendiente."}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {barber.specialties.length > 0 ? (
                      barber.specialties.map((specialty) => (
                        <span
                          key={specialty}
                          className="rounded-full bg-cream px-3 py-1 text-xs font-bold text-neutral-600"
                        >
                          {specialty}
                        </span>
                      ))
                    ) : (
                      <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-500">
                        Sin especialidades
                      </span>
                    )}
                  </div>

                  <details className="mt-5 border-t border-stone-200 pt-5">
                    <summary className="cursor-pointer rounded-xl px-1 py-2 text-sm font-black text-neutral-950 outline-none transition hover:text-brand-dark focus-visible:ring-2 focus-visible:ring-brand">
                      Editar datos
                    </summary>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        updateBarber(barber.id);
                      }}
                      className="mt-3 grid gap-3"
                    >
                      <label className="grid gap-2 text-sm font-black text-neutral-950">
                        Nombre
                        <input
                          className="input"
                          required
                          value={draft.name}
                          onChange={(event) => setDraft(barber.id, { name: event.target.value })}
                        />
                      </label>
                      <label className="grid gap-2 text-sm font-black text-neutral-950">
                        Especialidades
                        <input
                          className="input"
                          value={draft.specialties}
                          onChange={(event) =>
                            setDraft(barber.id, { specialties: event.target.value })
                          }
                        />
                      </label>
                      <label className="grid gap-2 text-sm font-black text-neutral-950">
                        Bio
                        <textarea
                          className="input min-h-20"
                          value={draft.bio}
                          onChange={(event) => setDraft(barber.id, { bio: event.target.value })}
                        />
                      </label>
                      <label className="flex items-center gap-3 text-sm font-black text-neutral-950">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--color-brand)]"
                          checked={draft.isActive}
                          onChange={(event) =>
                            setDraft(barber.id, { isActive: event.target.checked })
                          }
                        />
                        Disponible para reservas
                      </label>
                      <div className="flex flex-wrap gap-3">
                        <button type="submit" className="btn-primary" disabled={busy}>
                          {savingId === barber.id ? "Guardando..." : "Guardar cambios"}
                        </button>
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={busy}
                          onClick={() => updateBarber(barber.id, { isActive: !barber.isActive })}
                        >
                          <FiScissors aria-hidden />
                          {barber.isActive ? "Desactivar" : "Activar"}
                        </button>
                        <button
                          type="button"
                          className="btn-outline border-red-200 text-red-700 hover:border-red-300 hover:text-red-800"
                          disabled={busy}
                          onClick={() => setDeleteTarget(barber)}
                        >
                          <FiTrash2 aria-hidden />
                          {savingId === `delete:${barber.id}` ? "Eliminando..." : "Eliminar"}
                        </button>
                      </div>
                    </form>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </SectionCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar barbero"
        description={
          <>
            <p>
              Se intentara eliminar a <b>{deleteTarget?.name}</b>. Esto solo funcionara si no
              tiene citas registradas.
            </p>
            <p className="mt-2">
              Si ya tiene historial de citas, desactívalo para que deje de aparecer en reservas
              sin perder información operativa.
            </p>
          </>
        }
        confirmLabel="Eliminar barbero"
        pendingLabel="Eliminando..."
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteBarber(deleteTarget);
        }}
      />
    </div>
  );
}

export default AdminBarbersClient;

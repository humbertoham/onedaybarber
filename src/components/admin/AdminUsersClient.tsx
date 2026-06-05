"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiKey,
  FiPlus,
  FiSearch,
  FiShield,
  FiUserCheck,
  FiUserX,
  FiX,
} from "react-icons/fi";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import SectionCard from "@/components/ui/SectionCard";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";
import type { AdminUser, UserRole } from "@/lib/types";

type ListResponse<T> = { items: T[] };

type WhoamiResponse = {
  ok?: boolean;
  user?: { id: string; name: string; role: UserRole; isActive: boolean } | null;
};

const roleLabel: Record<UserRole, string> = {
  USER: "Usuario",
  ADMIN: "Admin",
  SUPER_ADMIN: "Super admin",
};

const roleTone: Record<UserRole, StatusTone> = {
  USER: "neutral",
  ADMIN: "info",
  SUPER_ADMIN: "brand",
};

const allRoles: UserRole[] = ["USER", "ADMIN", "SUPER_ADMIN"];

const errorMessages: Record<string, string> = {
  EMAIL_IN_USE: "Ese correo ya está registrado.",
  INVALID_NAME: "El nombre debe tener al menos 2 caracteres.",
  INVALID_EMAIL: "El correo no es válido.",
  INVALID_ROLE: "Selecciona un rol válido.",
  PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 10 caracteres.",
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga.",
  PASSWORD_NEEDS_LETTERS: "La contraseña debe incluir al menos una letra.",
  PASSWORD_NEEDS_NUMBERS: "La contraseña debe incluir al menos un número.",
  PASSWORD_HAS_WHITESPACE: "La contraseña no puede contener espacios.",
  PASSWORD_TOO_COMMON: "Esa contraseña es muy común. Elige una más segura.",
  LAST_SUPER_ADMIN_DEMOTION:
    "No puedes quitar el rol del único SUPER_ADMIN activo.",
  LAST_SUPER_ADMIN_DEACTIVATION:
    "No puedes desactivar al único SUPER_ADMIN activo.",
  USER_NOT_FOUND: "Usuario no encontrado.",
  EMPTY_PATCH: "No hay cambios que aplicar.",
};

async function readApiError(res: Response, fallback: string) {
  const data = (await res.json().catch(() => null)) as
    | { error?: string; message?: string }
    | null;
  const code = data?.error ?? "";
  return errorMessages[code] ?? data?.message ?? fallback;
}

export function AdminUsersClient() {
  const [items, setItems] = useState<AdminUser[]>([]);
  const [whoami, setWhoami] = useState<WhoamiResponse["user"] | null>(null);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminUser | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [activeTarget, setActiveTarget] = useState<AdminUser | null>(null);

  const isSuperAdmin = whoami?.role === "SUPER_ADMIN";

  async function loadWhoami() {
    try {
      const res = await fetch("/api/admin/whoami", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as WhoamiResponse | null;
      setWhoami(data?.user ?? null);
    } catch {
      setWhoami(null);
    }
  }

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams({ take: "100" });
      if (q.trim()) query.set("q", q.trim());
      if (roleFilter) query.set("role", roleFilter);
      if (activeFilter) query.set("active", activeFilter);
      const res = await fetch(`/api/admin/users?${query.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(await readApiError(res, "No se pudieron cargar los usuarios."));
      }
      const data = (await res.json()) as ListResponse<AdminUser>;
      setItems(data.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Error al cargar usuarios.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWhoami();
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, roleFilter, activeFilter]);

  async function patchUser(
    user: AdminUser,
    patch: { name?: string; role?: UserRole; isActive?: boolean }
  ) {
    setSavingId(user.id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        throw new Error(await readApiError(res, "No se pudo actualizar el usuario."));
      }
      setSuccess("Usuario actualizado.");
      await load();
      setEditTarget(null);
      return true;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Error al guardar.");
      return false;
    } finally {
      setSavingId(null);
    }
  }

  async function toggleActive(user: AdminUser) {
    if (!isSuperAdmin) return;
    setActiveTarget(user);
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
          <FiAlertTriangle aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-700">
          <FiCheckCircle aria-hidden className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <SectionCard
        kicker="Filtros"
        title="Buscar usuarios"
        description="Combina busqueda libre, rol y estado para acotar la lista."
        action={
          isSuperAdmin ? (
            <button
              type="button"
              className="btn-primary rounded-xl px-4"
              onClick={() => setCreateOpen(true)}
            >
              <FiPlus aria-hidden /> Crear usuario
            </button>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-semibold text-neutral-500">
              <FiShield aria-hidden /> Solo SUPER_ADMIN puede crear / editar
            </span>
          )
        }
      >
        <div className="grid gap-3 md:grid-cols-3">
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Buscar
            <span className="relative block">
              <FiSearch
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                className="input pl-9"
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="Nombre, correo o teléfono"
              />
            </span>
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Rol
            <select
              className="input"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value as UserRole | "")}
            >
              <option value="">Todos</option>
              {allRoles.map((role) => (
                <option key={role} value={role}>
                  {roleLabel[role]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Estado
            <select
              className="input"
              value={activeFilter}
              onChange={(event) =>
                setActiveFilter(event.target.value as "" | "true" | "false")
              }
            >
              <option value="">Todos</option>
              <option value="true">Activos</option>
              <option value="false">Inactivos</option>
            </select>
          </label>
        </div>
      </SectionCard>

      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-neutral-500">
          Cargando usuarios...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="Sin resultados"
          description="No hay usuarios para estos filtros."
        />
      ) : (
        <div className="table-wrap admin-scroll overflow-x-auto">
          <table className="min-w-[920px] w-full text-sm">
            <thead className="text-left text-[11px] font-bold uppercase tracking-[0.06em] text-neutral-500">
              <tr>
                <th className="px-4 py-3.5">Usuario</th>
                <th className="px-4 py-3.5">Correo</th>
                <th className="px-4 py-3.5">Rol</th>
                <th className="px-4 py-3.5">Estado</th>
                <th className="px-4 py-3.5">Creado</th>
                <th className="px-4 py-3.5">Actualizado</th>
                {isSuperAdmin && <th className="px-4 py-3.5">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {items.map((user) => {
                const isSelf = whoami?.id === user.id;
                return (
                  <tr key={user.id} className="align-top">
                    <td className="px-4 py-4">
                      <p className="font-bold text-neutral-950">{user.name}</p>
                      {user.phone && (
                        <p className="mt-0.5 text-xs text-neutral-500">{user.phone}</p>
                      )}
                      {isSelf && (
                        <p className="mt-1 inline-flex rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-dark">
                          Tu cuenta
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-neutral-700">{user.email}</td>
                    <td className="px-4 py-4">
                      <StatusBadge tone={roleTone[user.role]}>
                        {roleLabel[user.role]}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge tone={user.isActive ? "success" : "danger"}>
                        {user.isActive ? "Activo" : "Inactivo"}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-4 text-xs text-neutral-500">
                      {new Date(user.createdAt).toLocaleDateString("es-MX")}
                    </td>
                    <td className="px-4 py-4 text-xs text-neutral-500">
                      {user.updatedAt
                        ? new Date(user.updatedAt).toLocaleDateString("es-MX")
                        : "-"}
                    </td>
                    {isSuperAdmin && (
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="btn-outline min-h-0 rounded-xl px-3 py-2 text-xs"
                            disabled={savingId === user.id}
                            onClick={() => setEditTarget(user)}
                          >
                            <FiUserCheck aria-hidden /> Editar
                          </button>
                          <button
                            type="button"
                            className="btn-outline min-h-0 rounded-xl px-3 py-2 text-xs"
                            disabled={savingId === user.id}
                            onClick={() => toggleActive(user)}
                          >
                            {user.isActive ? (
                              <>
                                <FiUserX aria-hidden /> Desactivar
                              </>
                            ) : (
                              <>
                                <FiUserCheck aria-hidden /> Activar
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className="btn-outline min-h-0 rounded-xl px-3 py-2 text-xs"
                            disabled={savingId === user.id}
                            onClick={() => setResetTarget(user)}
                          >
                            <FiKey aria-hidden /> Reset password
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CreateUserModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={async () => {
          setCreateOpen(false);
          setSuccess("Usuario creado correctamente.");
          await load();
        }}
        onError={(message) => setError(message)}
      />

      <EditUserModal
        user={editTarget}
        currentUserId={whoami?.id ?? null}
        savingId={savingId}
        onClose={() => setEditTarget(null)}
        onSubmit={async (patch) => {
          if (editTarget) await patchUser(editTarget, patch);
        }}
      />

      <ResetPasswordModal
        user={resetTarget}
        onClose={() => setResetTarget(null)}
        onDone={async () => {
          setResetTarget(null);
          setSuccess("Contraseña temporal actualizada. Compártela manualmente al usuario.");
        }}
        onError={(message) => setError(message)}
      />

      <ConfirmDialog
        open={Boolean(activeTarget)}
        title={activeTarget?.isActive ? "Desactivar usuario" : "Activar usuario"}
        description={
          activeTarget?.isActive ? (
            <>
              <p>
                <b>{activeTarget.name}</b> no podrá iniciar sesión mientras esté inactivo.
              </p>
              <p className="mt-2">
                Esta acción no borra historial ni citas; solo bloquea el acceso a la cuenta.
              </p>
            </>
          ) : (
            <>
              <p>
                <b>{activeTarget?.name}</b> podrá iniciar sesión de nuevo.
              </p>
              <p className="mt-2">Revisa que su rol sea correcto antes de activarlo.</p>
            </>
          )
        }
        confirmLabel={activeTarget?.isActive ? "Desactivar usuario" : "Activar usuario"}
        pendingLabel="Guardando..."
        destructive={activeTarget?.isActive ?? false}
        onClose={() => setActiveTarget(null)}
        onConfirm={async () => {
          if (!activeTarget) return;
          const ok = await patchUser(activeTarget, { isActive: !activeTarget.isActive });
          if (!ok) throw new Error("No se pudo actualizar el usuario.");
        }}
      />
    </div>
  );
}

function CreateUserModal({
  open,
  onClose,
  onCreated,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  onError: (message: string) => void;
}) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "ADMIN" as UserRole,
    password: "",
    isActive: true,
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setForm({ name: "", email: "", role: "ADMIN", password: "", isActive: true });
    }
  }, [open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        throw new Error(await readApiError(res, "No se pudo crear el usuario."));
      }
      onCreated();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Error al crear.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Crear usuario"
      description="La contraseña temporal se usa para el primer acceso. Compártela en un canal seguro."
      onClose={onClose}
      className="sm:max-w-lg"
    >
      <form onSubmit={submit} className="grid gap-4">
        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
          Nombre completo
          <input
            className="input"
            required
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            placeholder="Nombre del usuario"
          />
        </label>
        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
          Correo
          <input
            className="input"
            type="email"
            required
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            placeholder="usuario@onedaybarberia.com"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Rol
            <select
              className="input"
              value={form.role}
              onChange={(event) =>
                setForm((current) => ({ ...current, role: event.target.value as UserRole }))
              }
            >
              {allRoles.map((role) => (
                <option key={role} value={role}>
                  {roleLabel[role]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Estado inicial
            <select
              className="input"
              value={form.isActive ? "true" : "false"}
              onChange={(event) =>
                setForm((current) => ({ ...current, isActive: event.target.value === "true" }))
              }
            >
              <option value="true">Activo</option>
              <option value="false">Inactivo</option>
            </select>
          </label>
        </div>
        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
          Contraseña temporal
          <input
            className="input"
            type="text"
            required
            minLength={10}
            value={form.password}
            onChange={(event) =>
              setForm((current) => ({ ...current, password: event.target.value }))
            }
            placeholder="Mínimo 10 caracteres con letras y números"
            autoComplete="new-password"
          />
          <span className="text-[11px] font-normal normal-case tracking-normal text-neutral-500">
            Comparte esta contraseña por un canal seguro y pide al usuario cambiarla en su primer
            acceso.
          </span>
        </label>
        <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <button
            type="button"
            className="btn-outline rounded-xl px-4"
            onClick={onClose}
            disabled={submitting}
          >
            Cancelar
          </button>
          <button type="submit" className="btn-primary rounded-xl px-4" disabled={submitting}>
            {submitting ? "Creando..." : "Crear usuario"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditUserModal({
  user,
  currentUserId,
  savingId,
  onClose,
  onSubmit,
}: {
  user: AdminUser | null;
  currentUserId: string | null;
  savingId: string | null;
  onClose: () => void;
  onSubmit: (patch: { name?: string; role?: UserRole; isActive?: boolean }) => Promise<void> | void;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("USER");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setRole(user.role);
      setIsActive(user.isActive);
    }
  }, [user]);

  const isSelf = useMemo(
    () => Boolean(user && currentUserId && user.id === currentUserId),
    [user, currentUserId]
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const patch: { name?: string; role?: UserRole; isActive?: boolean } = {};
    if (name !== user.name) patch.name = name;
    if (role !== user.role) patch.role = role;
    if (isActive !== user.isActive) patch.isActive = isActive;
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }
    await onSubmit(patch);
  }

  return (
    <Modal
      open={Boolean(user)}
      title={user ? `Editar ${user.name}` : "Editar usuario"}
      description="Actualiza nombre, rol o estado de la cuenta. Los cambios quedan auditados."
      onClose={onClose}
      className="sm:max-w-lg"
    >
      {user && (
        <form onSubmit={submit} className="grid gap-4">
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Nombre
            <input
              className="input"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
              Rol
              <select
                className="input"
                value={role}
                onChange={(event) => setRole(event.target.value as UserRole)}
              >
                {allRoles.map((value) => (
                  <option key={value} value={value}>
                    {roleLabel[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
              Estado
              <select
                className="input"
                value={isActive ? "true" : "false"}
                onChange={(event) => setIsActive(event.target.value === "true")}
              >
                <option value="true">Activo</option>
                <option value="false">Inactivo</option>
              </select>
            </label>
          </div>
          {isSelf && role !== user.role && role !== "SUPER_ADMIN" && user.role === "SUPER_ADMIN" && (
            <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-800">
              Estás degradando tu propio rol. Si eres el único SUPER_ADMIN activo, la acción será
              bloqueada.
            </p>
          )}
          <p className="rounded-2xl border border-stone-200 bg-cream/40 p-3 text-xs leading-5 text-neutral-600">
            Recordatorio de seguridad: el correo no se puede cambiar desde aqui (es la identidad de
            login). Si necesitas modificarlo, crea un caso para el administrador.
          </p>
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <button
              type="button"
              className="btn-outline rounded-xl px-4"
              onClick={onClose}
              disabled={savingId === user.id}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-primary rounded-xl px-4"
              disabled={savingId === user.id}
            >
              {savingId === user.id ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function ResetPasswordModal({
  user,
  onClose,
  onDone,
  onError,
}: {
  user: AdminUser | null;
  onClose: () => void;
  onDone: () => void;
  onError: (message: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) setPassword("");
  }, [user]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/users/${user.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        throw new Error(await readApiError(res, "No se pudo restablecer la contraseña."));
      }
      setPassword("");
      onDone();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Error al restablecer.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={Boolean(user)}
      title={user ? `Reset password — ${user.name}` : "Reset password"}
      description="Define una contraseña temporal y compártela manualmente con el usuario."
      onClose={onClose}
      className="sm:max-w-md"
    >
      {user && (
        <form onSubmit={submit} className="grid gap-4">
          <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            <FiAlertTriangle aria-hidden className="mr-1 inline-block" />
            Esta contraseña se aplica de inmediato. El usuario podrá usarla para entrar y debería
            cambiarla en su perfil después.
          </p>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Nueva contraseña temporal
            <input
              className="input"
              type="text"
              required
              minLength={10}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Mínimo 10 caracteres con letras y números"
              autoComplete="new-password"
            />
          </label>
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <button
              type="button"
              className="btn-outline rounded-xl px-4"
              onClick={onClose}
              disabled={submitting}
            >
              <FiX aria-hidden /> Cancelar
            </button>
            <button type="submit" className="btn-primary rounded-xl px-4" disabled={submitting}>
              {submitting ? "Guardando..." : "Aplicar contraseña"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default AdminUsersClient;

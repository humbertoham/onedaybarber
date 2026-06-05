"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiCreditCard,
  FiDollarSign,
  FiInfo,
  FiRefreshCw,
  FiScissors,
  FiShield,
  FiUser,
} from "react-icons/fi";
import type {
  Appointment,
  Barber,
  BookingDraft,
  PaymentMethod,
  Service,
  TimeSlot,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import Container from "@/components/ui/Container";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import ServiceSelector from "./ServiceSelector";
import BarberSelector from "./BarberSelector";
import DateSelector from "./DateSelector";
import TimeSlotSelector from "./TimeSlotSelector";
import BookingSummary from "./BookingSummary";
import { BUSINESS_HOURS } from "@/lib/constants";

const steps = [
  { label: "Servicio", short: "Servicio" },
  { label: "Barbero", short: "Barbero" },
  { label: "Fecha y hora", short: "Horario" },
  { label: "Datos", short: "Datos" },
  { label: "Pago", short: "Pago" },
  { label: "Confirmación", short: "Confirmar" },
];

type ApiList<T> = { items: T[] };
type CurrentBookingUser = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  customerId?: string | null;
};
type AppointmentResponse = {
  item: Appointment;
  checkoutUrl?: string;
  paymentId?: string;
};

const initialDraft: BookingDraft = {
  paymentMethod: "CASH",
  acceptedPolicy: false,
  customer: {
    fullName: "",
    phone: "",
    email: "",
    notes: "",
  },
};

function getErrorMessage(errorCode?: string) {
  if (errorCode === "CUSTOMER_LOCKED") {
    return "No pudimos completar tu reserva porque existe una situación pendiente con una cita anterior. Por favor comunícate con ONE DAY Barbería para resolverlo.";
  }

  const messages: Record<string, string> = {
    INVALID_INPUT: "Revisa los datos de la reserva.",
    POLICY_NOT_ACCEPTED: "Debes aceptar la política de cancelación para reservar.",
    BARBER_NOT_FOUND: "El barbero seleccionado ya no está disponible.",
    SERVICE_NOT_FOUND: "El servicio seleccionado ya no está disponible.",
    OUTSIDE_BUSINESS_HOURS: "Ese horario está fuera del horario de atención.",
    SLOT_UNAVAILABLE:
      "Ese horario acaba de ser reservado o ya no está disponible. Por favor elige otro horario.",
    PAST_APPOINTMENT: "Ese horario ya paso. Elige una fecha y hora disponible.",
    DUPLICATE_APPOINTMENT:
      "Ya existe una reserva igual con esos datos. Revisa tus citas o elige otro horario.",
    BLOCKED_SLOT_CONFLICT:
      "Ese horario ya está ocupado. Elige otro horario.",
    CUSTOMER_LOCKED:
      "Por una cita pendiente de aclaración, necesitamos que contactes a ONE DAY antes de reservar de nuevo.",
    PAYMENT_CONFIG_MISSING:
      "Mercado Pago aún no está configurado. Puedes elegir pago en efectivo o intentar más tarde.",
    PAYMENT_PROVIDER_ERROR:
      "Mercado Pago no pudo iniciar el checkout. No se hizo ningún cargo.",
    PAYMENT_BASE_URL_INVALID:
      "Falta configurar la URL pública del sitio para usar Mercado Pago.",
  };
  return messages[errorCode ?? ""] ?? "No se pudo completar la acción. Intenta de nuevo.";
}

const SLOT_CONFLICT_CODES = new Set([
  "SLOT_UNAVAILABLE",
  "DUPLICATE_APPOINTMENT",
  "BLOCKED_SLOT_CONFLICT",
  "PAST_APPOINTMENT",
  "OUTSIDE_BUSINESS_HOURS",
]);

type ApiErrorPayload = { code: string | null; message: string };

async function readApiError(res: Response): Promise<ApiErrorPayload> {
  const payload = (await res.json().catch(() => null)) as { error?: string } | null;
  const code = payload?.error ?? null;
  return { code, message: getErrorMessage(code ?? undefined) };
}

export function BookingStepper() {
  const [activeStep, setActiveStep] = useState(0);
  const [draft, setDraft] = useState<BookingDraft>(initialDraft);
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loadingBaseData, setLoadingBaseData] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successAppointment, setSuccessAppointment] = useState<Appointment | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentBookingUser | null>(null);
  const [website, setWebsite] = useState("");
  // Phase 8: bump to force re-fetch of `/api/availability` after a conflict
  // sends the customer back to the date/time step.
  const [slotRefreshKey, setSlotRefreshKey] = useState(0);

  const selectedService = useMemo(
    () => services.find((service) => service.id === draft.serviceId),
    [draft.serviceId, services]
  );
  const selectedBarber = useMemo(
    () => barbers.find((barber) => barber.id === draft.barberId),
    [draft.barberId, barbers]
  );

  useEffect(() => {
    let mounted = true;

    async function loadCurrentUser() {
      try {
        const res = await fetch("/api/auth/me", {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) return;
        const user = (await res.json()) as CurrentBookingUser;
        if (!mounted) return;
        setCurrentUser(user);
        setDraft((current) => ({
          ...current,
          customer: {
            ...current.customer,
            fullName: current.customer.fullName || user.name || "",
            phone: current.customer.phone || user.phone || "",
            email: user.email || current.customer.email || "",
          },
        }));
      } catch {
        // Guest booking remains available when there is no active session.
      }
    }

    async function loadBaseData() {
      setLoadingBaseData(true);
      setError(null);
      try {
        const [servicesRes, barbersRes] = await Promise.all([
          fetch("/api/services", { cache: "no-store" }),
          fetch("/api/barbers", { cache: "no-store" }),
        ]);

        if (!servicesRes.ok) throw new Error((await readApiError(servicesRes)).message);
        if (!barbersRes.ok) throw new Error((await readApiError(barbersRes)).message);

        const servicesData = (await servicesRes.json()) as ApiList<Service>;
        const barbersData = (await barbersRes.json()) as ApiList<Barber>;

        if (!mounted) return;
        setServices(servicesData.items);
        setBarbers(barbersData.items);
      } catch (loadError) {
        if (!mounted) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "No se pudieron cargar servicios y barberos."
        );
      } finally {
        if (mounted) setLoadingBaseData(false);
      }
    }

    loadCurrentUser();
    loadBaseData();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    async function loadSlots() {
      if (!draft.serviceId || !draft.barberId || !draft.date) {
        setSlots([]);
        return;
      }

      setLoadingSlots(true);
      setError(null);
      try {
        const query = new URLSearchParams({
          serviceId: draft.serviceId,
          barberId: draft.barberId,
          date: draft.date,
        });
        const res = await fetch(`/api/availability?${query.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error((await readApiError(res)).message);

        const data = (await res.json()) as ApiList<TimeSlot>;
        if (!mounted) return;
        setSlots(data.items);
      } catch (slotError) {
        if (!mounted) return;
        setSlots([]);
        setError(
          slotError instanceof Error
            ? slotError.message
            : "No se pudieron cargar horarios."
        );
      } finally {
        if (mounted) setLoadingSlots(false);
      }
    }

    loadSlots();
    return () => {
      mounted = false;
    };
  }, [draft.serviceId, draft.barberId, draft.date, slotRefreshKey]);

  const hasCustomerInfo =
    draft.customer.fullName.trim().length >= 2 && draft.customer.phone.trim().length >= 10;

  const canContinue =
    (activeStep === 0 && !!draft.serviceId) ||
    (activeStep === 1 && !!draft.barberId) ||
    (activeStep === 2 && !!draft.date && !!draft.time) ||
    (activeStep === 3 && hasCustomerInfo) ||
    (activeStep === 4 && !!draft.paymentMethod && draft.acceptedPolicy === true) ||
    activeStep === 5;

  function next() {
    if (activeStep < steps.length - 1 && canContinue) {
      setActiveStep((current) => current + 1);
    }
  }

  function back() {
    setActiveStep((current) => Math.max(0, current - 1));
  }

  async function submitAppointment() {
    if (!selectedService || !selectedBarber || !draft.date || !draft.time) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          serviceId: selectedService.id,
          barberId: selectedBarber.id,
          date: draft.date,
          time: draft.time,
          paymentMethod: draft.paymentMethod,
          acceptedPolicy: draft.acceptedPolicy,
          customer: draft.customer,
          notes: draft.customer.notes,
          website,
        }),
      });

      if (!res.ok) {
        const apiError = await readApiError(res);
        // Phase 8 — race-safe conflict UX. If the slot was just taken or is
        // otherwise no longer available, send the customer back to the
        // date/time step and trigger a slot refresh so they pick a new one.
        if (apiError.code && SLOT_CONFLICT_CODES.has(apiError.code)) {
          setError(apiError.message);
          setDraft((current) => ({ ...current, time: undefined }));
          setSlotRefreshKey((value) => value + 1);
          setActiveStep(2);
          return;
        }
        throw new Error(apiError.message);
      }
      const data = (await res.json()) as AppointmentResponse;

      if (draft.paymentMethod === "MERCADO_PAGO") {
        if (!data.checkoutUrl) {
          throw new Error("Mercado Pago no devolvió un link de checkout.");
        }
        window.location.assign(data.checkoutUrl);
        return;
      }

      setSuccessAppointment(data.item);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudo confirmar la cita."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function resetBooking() {
    setDraft(initialDraft);
    setSlots([]);
    setActiveStep(0);
    setSuccessAppointment(null);
    setError(null);
    setWebsite("");
  }

  const progress = ((activeStep + 1) / steps.length) * 100;

  return (
    <section className="section surface-cream relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-[-10%] h-[28rem] w-[28rem] rounded-full bg-brand/10 blur-[140px]"
      />
      <Container className="relative">
        <div className="max-w-3xl">
          <span className="kicker">
            <FiScissors aria-hidden /> Reservar
          </span>
          <h1 className="mt-4 font-display text-4xl font-bold leading-[1.05] tracking-tight text-neutral-950 md:text-6xl">
            Agenda tu cita en{" "}
            <span className="text-gradient-brand">ONE DAY</span>.
          </h1>
          <p className="mt-4 text-base leading-7 text-neutral-600 md:text-lg md:leading-8">
            Elige servicio, barbero y horario. Puedes pagar en barbería o iniciar
            tu pago en línea con Mercado Pago de forma segura.
          </p>
        </div>

        {/* Progress + steps */}
        <div className="mt-10 rounded-3xl border border-stone-200/80 bg-white p-3 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.3)] sm:p-4">
          <div className="hidden md:block">
            <ol className="grid grid-cols-6 gap-2" aria-label="Pasos de reserva">
              {steps.map((step, index) => {
                const complete = index < activeStep;
                const current = index === activeStep;
                return (
                  <li key={step.label}>
                    <button
                      type="button"
                      onClick={() => setActiveStep(index)}
                      className={cn(
                        "flex h-14 w-full items-center gap-3 rounded-2xl border px-3 text-left text-xs font-bold transition sm:text-sm",
                        current
                          ? "border-brand bg-gradient-to-b from-brand-light to-brand text-black shadow-[0_10px_22px_-14px_rgba(208,136,25,0.85)]"
                          : complete
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-stone-200 bg-white text-neutral-500 hover:border-stone-300"
                      )}
                      aria-current={current ? "step" : undefined}
                    >
                      <span
                        className={cn(
                          "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs",
                          current
                            ? "bg-white/85 text-neutral-950"
                            : complete
                            ? "bg-emerald-600 text-white"
                            : "bg-neutral-100 text-neutral-500"
                        )}
                      >
                        {complete ? <FiCheck aria-hidden /> : index + 1}
                      </span>
                      <span className="truncate">{step.label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="md:hidden">
            <div className="flex items-center justify-between gap-3 px-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-dark">
                Paso {activeStep + 1} de {steps.length}
              </p>
              <p className="text-sm font-bold text-neutral-950">
                {steps[activeStep].short}
              </p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-light to-brand transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
            <FiInfo aria-hidden className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
          <div className="rounded-3xl border border-stone-200/80 bg-white p-4 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.3)] md:p-6">
            <div className="absolute left-[-9999px]" aria-hidden="true">
              <label>
                Website
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                />
              </label>
            </div>
            {successAppointment ? (
              <div className="grid min-h-96 place-items-center text-center">
                <div className="max-w-xl">
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_18px_36px_-18px_rgba(5,150,105,0.7)]">
                    <FiCheck className="h-7 w-7" aria-hidden />
                  </div>
                  <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-neutral-950">
                    ¡Cita recibida!
                  </h2>
                  <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-neutral-600">
                    Tu cita quedó registrada. Pagarás en barbería al finalizar
                    tu servicio. El equipo de ONE DAY puede enviarte
                    confirmación manual por WhatsApp si es necesario.
                  </p>
                  <dl className="mt-6 grid gap-2 rounded-2xl border border-stone-100 bg-cream/40 p-5 text-left text-sm">
                    <SuccessRow label="Servicio" value={successAppointment.service.name} />
                    <SuccessRow label="Barbero" value={successAppointment.barber.name} />
                    <SuccessRow label="Fecha" value={successAppointment.appointmentDate.slice(0, 10)} />
                    <SuccessRow label="Hora" value={successAppointment.startTime} />
                    <SuccessRow label="Cliente" value={successAppointment.customer.fullName} />
                    <SuccessRow label="Pago" value="Efectivo en barbería" />
                  </dl>
                  {successAppointment.cancellationUrl && (
                    <div className="mt-4 rounded-2xl border border-brand/25 bg-gradient-to-br from-brand-soft/60 to-white p-4 text-sm leading-6 text-neutral-700">
                      Guarda este enlace por si necesitas cancelar con
                      anticipación o hacer cambios dentro del límite permitido:{" "}
                      <a
                        href={successAppointment.cancellationUrl}
                        className="font-bold text-brand-dark underline underline-offset-4"
                      >
                        cancelar cita
                      </a>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={resetBooking}
                    className="btn-primary mt-6 rounded-full px-6"
                  >
                    Nueva reserva
                  </button>
                </div>
              </div>
            ) : (
              <>
                {activeStep === 0 && (
                  <div>
                    <StepHeader
                      kicker="Paso 01"
                      title="Elige servicio"
                      description="Selecciona lo que necesitas y revisa duración y precio."
                    />
                    <div className="mt-5">
                      {loadingBaseData ? (
                        <LoadingBlock label="Cargando servicios…" />
                      ) : services.length > 0 ? (
                        <ServiceSelector
                          services={services}
                          selectedServiceId={draft.serviceId}
                          onSelect={(service) =>
                            setDraft((current) => ({
                              ...current,
                              serviceId: service.id,
                              time: undefined,
                            }))
                          }
                        />
                      ) : (
                        <EmptyBlock label="No hay servicios activos. Ejecuta el seed o agrega servicios desde admin." />
                      )}
                    </div>
                  </div>
                )}

                {activeStep === 1 && (
                  <div>
                    <StepHeader
                      kicker="Paso 02"
                      title="Selecciona barbero"
                      description="Elige con quién quieres atenderte."
                    />
                    <div className="mt-5">
                      {loadingBaseData ? (
                        <LoadingBlock label="Cargando barberos…" />
                      ) : barbers.length > 0 ? (
                        <BarberSelector
                          barbers={barbers}
                          selectedBarberId={draft.barberId}
                          onSelect={(barber) =>
                            setDraft((current) => ({
                              ...current,
                              barberId: barber.id,
                              time: undefined,
                            }))
                          }
                        />
                      ) : (
                        <EmptyBlock label="No hay barberos activos. Ejecuta el seed o agrega barberos desde admin." />
                      )}
                    </div>
                  </div>
                )}

                {activeStep === 2 && (
                  <div className="grid gap-6">
                    <StepHeader
                      kicker="Paso 03"
                      title="Fecha y hora"
                      description={BUSINESS_HOURS.scheduleLabel}
                    />
                    <DateSelector
                      value={draft.date}
                      onChange={(date) =>
                        setDraft((current) => ({ ...current, date, time: undefined }))
                      }
                    />
                    {loadingSlots ? (
                      <LoadingBlock label="Buscando horarios…" />
                    ) : draft.date && selectedService && selectedBarber ? (
                      slots.length > 0 ? (
                        <TimeSlotSelector
                          slots={slots}
                          selectedTime={draft.time}
                          onSelect={(slot) =>
                            setDraft((current) => ({ ...current, time: slot.value }))
                          }
                        />
                      ) : (
                        <EmptyBlock label="No hay horarios disponibles para esa fecha. Prueba otro día." />
                      )
                    ) : (
                      <EmptyBlock label="Selecciona servicio, barbero y fecha para ver horarios." />
                    )}
                  </div>
                )}

                {activeStep === 3 && (
                  <div>
                    <StepHeader
                      kicker="Paso 04"
                      title="Tus datos"
                      description="Déjanos la información necesaria para confirmar la cita."
                    />
                    {currentUser ? (
                      <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
                        Estas reservando con tu cuenta. Usaremos tu correo de
                        acceso para guardar la cita en <b>Mis citas</b>.
                      </div>
                    ) : (
                      <div className="mt-5 rounded-2xl border border-brand/20 bg-brand-soft/40 p-4 text-sm leading-6 text-neutral-700">
                        Ya tienes cuenta?{" "}
                        <Link
                          href="/login?next=/reservar"
                          className="font-bold text-brand-dark underline underline-offset-4"
                        >
                          Inicia sesión
                        </Link>{" "}
                        para guardar tus citas y verlas después.
                      </div>
                    )}
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <FieldLabel icon={<FiUser aria-hidden />} label="Nombre completo">
                        <Input
                          value={draft.customer.fullName}
                          onChange={(event) =>
                            setDraft((current) => ({
                              ...current,
                              customer: {
                                ...current.customer,
                                fullName: event.target.value,
                              },
                            }))
                          }
                          placeholder="Tu nombre"
                        />
                      </FieldLabel>
                      <FieldLabel label="Teléfono">
                        <Input
                          value={draft.customer.phone}
                          onChange={(event) =>
                            setDraft((current) => ({
                              ...current,
                              customer: {
                                ...current.customer,
                                phone: event.target.value,
                              },
                            }))
                          }
                          placeholder="+52"
                        />
                      </FieldLabel>
                      <FieldLabel label="Email (opcional)" colSpan>
                        <Input
                          type="email"
                          value={draft.customer.email ?? ""}
                          readOnly={Boolean(currentUser?.email)}
                          onChange={(event) =>
                            setDraft((current) => ({
                              ...current,
                              customer: {
                                ...current.customer,
                                email: event.target.value,
                              },
                            }))
                          }
                          placeholder="tu@email.com"
                          className={
                            currentUser?.email ? "bg-neutral-50 text-neutral-500" : undefined
                          }
                        />
                      </FieldLabel>
                      <FieldLabel label="Notas (opcional)" colSpan>
                        <Textarea
                          value={draft.customer.notes}
                          onChange={(event) =>
                            setDraft((current) => ({
                              ...current,
                              customer: {
                                ...current.customer,
                                notes: event.target.value,
                              },
                            }))
                          }
                          placeholder="Cuéntanos si buscas un estilo específico."
                        />
                      </FieldLabel>
                    </div>
                  </div>
                )}

                {activeStep === 4 && (
                  <PaymentStep
                    paymentMethod={draft.paymentMethod}
                    acceptedPolicy={draft.acceptedPolicy === true}
                    onPaymentMethodChange={(paymentMethod) =>
                      setDraft((current) => ({ ...current, paymentMethod }))
                    }
                    onPolicyChange={(acceptedPolicy) =>
                      setDraft((current) => ({ ...current, acceptedPolicy }))
                    }
                  />
                )}

                {activeStep === 5 && (
                  <div className="grid min-h-80 place-items-center text-center">
                    <div>
                      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-brand-light to-brand text-black shadow-[0_18px_36px_-18px_rgba(208,136,25,0.85)]">
                        <FiCheck className="h-7 w-7" aria-hidden />
                      </div>
                      <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-neutral-950">
                        Revisa y confirma
                      </h2>
                      <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-neutral-600">
                        {draft.paymentMethod === "CASH"
                          ? "Tu horario queda sujeto a confirmación. Pagarás en barbería al finalizar tu servicio."
                          : "Serás redirigido a Mercado Pago. Tu cita se confirma cuando el pago sea aprobado."}
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-8 flex flex-col-reverse justify-between gap-3 border-t border-stone-100 pt-5 sm:flex-row">
                  <button
                    type="button"
                    onClick={back}
                    disabled={activeStep === 0 || submitting}
                    className="btn-outline rounded-full px-5 disabled:pointer-events-none disabled:opacity-40"
                  >
                    <FiChevronLeft aria-hidden />
                    Atrás
                  </button>
                  {activeStep < steps.length - 1 ? (
                    <button
                      type="button"
                      onClick={next}
                      disabled={!canContinue}
                      className="btn-primary rounded-full px-6 disabled:pointer-events-none disabled:opacity-45"
                    >
                      Continuar
                      <FiChevronRight aria-hidden />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary rounded-full px-6 disabled:pointer-events-none disabled:opacity-45"
                      onClick={submitAppointment}
                      disabled={submitting}
                    >
                      {submitting ? (
                        <>
                          <FiRefreshCw className="animate-spin" aria-hidden />
                          {draft.paymentMethod === "MERCADO_PAGO"
                            ? "Abriendo Mercado Pago…"
                            : "Confirmando…"}
                        </>
                      ) : draft.paymentMethod === "MERCADO_PAGO" ? (
                        <>Pagar con Mercado Pago <FiCreditCard aria-hidden /></>
                      ) : (
                        <>Confirmar cita <FiCheck aria-hidden /></>
                      )}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <BookingSummary draft={draft} service={selectedService} barber={selectedBarber} />
        </div>
      </Container>
    </section>
  );
}

function StepHeader({
  kicker,
  title,
  description,
}: {
  kicker: string;
  title: string;
  description: string;
}) {
  return (
    <div>
      <span className="kicker">{kicker}</span>
      <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-neutral-950">
        {title}
      </h2>
      <p className="mt-2 text-sm leading-6 text-neutral-600">{description}</p>
    </div>
  );
}

function FieldLabel({
  label,
  icon,
  children,
  colSpan,
}: {
  label: string;
  icon?: ReactNode;
  children: ReactNode;
  colSpan?: boolean;
}) {
  return (
    <label className={cn("grid gap-1.5", colSpan && "sm:col-span-2")}>
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
        {icon}
        {label}
      </span>
      {children}
    </label>
  );
}

function PaymentStep({
  paymentMethod,
  acceptedPolicy,
  onPaymentMethodChange,
  onPolicyChange,
}: {
  paymentMethod: PaymentMethod;
  acceptedPolicy: boolean;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onPolicyChange: (accepted: boolean) => void;
}) {
  return (
    <div>
      <StepHeader
        kicker="Paso 05"
        title="Pago y política"
        description="Elige cómo quieres manejar el pago. Cuidamos tu tiempo y el de nuestros barberos con reglas claras y justas."
      />

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <PaymentCard
          active={paymentMethod === "CASH"}
          icon={<FiDollarSign aria-hidden />}
          title="Pagar en barbería"
          description="Pagarás en efectivo al finalizar tu servicio. Tu horario queda sujeto a confirmación."
          tag="Sin pago anticipado"
          onClick={() => onPaymentMethodChange("CASH")}
        />
        <PaymentCard
          active={paymentMethod === "MERCADO_PAGO"}
          icon={<FiCreditCard aria-hidden />}
          title="Pagar ahora con Mercado Pago"
          description="Tu cita se confirma cuando Mercado Pago apruebe el pago. No guardamos datos de tarjeta."
          tag="Recomendado"
          onClick={() => onPaymentMethodChange("MERCADO_PAGO")}
        />
      </div>

      <label className="mt-5 flex gap-3 rounded-2xl border border-brand/25 bg-gradient-to-br from-brand-soft/60 to-white p-4 text-left">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-brand)]"
          checked={acceptedPolicy}
          onChange={(event) => onPolicyChange(event.target.checked)}
        />
        <span className="text-sm leading-6 text-neutral-700">
          <b>Entiendo la política de cancelación.</b> Debo cancelar con
          anticipación usando mi enlace seguro o contactando directamente a la
          barbería. Si no asisto y no cancelo, ONE DAY Barbería podrá
          aplicar una cuota de $100 MXN o bloquear temporalmente nuevas reservas
          hasta aclarar la situación.{" "}
          <Link
            href="/politicas/cancelacion"
            className="font-bold text-brand-dark underline underline-offset-4"
          >
            Ver política
          </Link>
        </span>
      </label>

      <div className="mt-4 flex gap-3 rounded-2xl border border-stone-200 bg-cream/60 p-4 text-sm leading-6 text-neutral-600">
        <FiShield className="mt-1 shrink-0 text-brand-dark" aria-hidden />
        <p>
          Si pagas en línea, verificaremos el pago desde el servidor con Mercado
          Pago antes de marcar la cita como confirmada.
        </p>
      </div>
    </div>
  );
}

function PaymentCard({
  active,
  icon,
  title,
  description,
  onClick,
  tag,
}: {
  active: boolean;
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  tag?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "relative overflow-hidden rounded-2xl border p-5 text-left transition",
        active
          ? "border-brand bg-gradient-to-br from-brand-soft via-white to-white ring-2 ring-brand/30 shadow-[0_18px_40px_-22px_rgba(208,136,25,0.7)]"
          : "border-stone-200 bg-white hover:-translate-y-0.5 hover:border-brand"
      )}
    >
      {active && (
        <span
          aria-hidden
          className="absolute right-4 top-4 grid h-7 w-7 place-items-center rounded-full bg-brand text-black shadow-[0_8px_16px_-8px_rgba(208,136,25,0.85)]"
        >
          <FiCheck />
        </span>
      )}
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-neutral-950 to-neutral-800 text-white">
        {icon}
      </span>
      {tag && (
        <span className="mt-4 inline-flex rounded-full border border-brand/30 bg-brand/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-dark">
          {tag}
        </span>
      )}
      <span className="mt-2 block font-display text-lg font-bold text-neutral-950">
        {title}
      </span>
      <span className="mt-2 block text-sm leading-6 text-neutral-600">{description}</span>
    </button>
  );
}

function SuccessRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-stone-100 py-1.5 last:border-0">
      <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">{label}</span>
      <span className="text-sm font-bold text-neutral-950">{value}</span>
    </div>
  );
}

function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-cream/60 p-6 text-sm font-bold text-neutral-600">
      <FiRefreshCw className="animate-spin text-brand-dark" aria-hidden />
      {label}
    </div>
  );
}

function EmptyBlock({ label }: { label: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-stone-300 bg-cream/40 p-6 text-center text-sm font-bold text-neutral-600">
      {label}
    </div>
  );
}

export default BookingStepper;

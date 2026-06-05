"use client";

import { useMemo, useState } from "react";
import { FaWhatsapp } from "react-icons/fa";
import { FiAlertCircle } from "react-icons/fi";
import type { Appointment, CustomerPenalty } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  buildAppointmentCancelledMessage,
  buildAppointmentConfirmationMessage,
  buildAppointmentReminderMessage,
  buildCancellationLinkMessage,
  buildGeneralContactMessage,
  buildNoShowMessage,
  buildPaymentConfirmedMessage,
  buildPaymentPendingMessage,
  buildPendingPenaltyMessage,
  buildRebookingMessage,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";

type CustomerContact = {
  fullName: string;
  phone?: string | null;
};

type ActionId =
  | "confirmation"
  | "reminder"
  | "cancellation-link"
  | "payment-pending"
  | "payment-confirmed"
  | "cancelled"
  | "no-show"
  | "penalty"
  | "rebooking"
  | "general";

type AdminWhatsAppActionsProps = {
  appointment?: Appointment;
  customer?: CustomerContact;
  penalty?: CustomerPenalty;
  compact?: boolean;
  onError?: (message: string) => void;
  onActionComplete?: () => void;
};

async function readApiError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
  return data?.message ?? data?.error ?? fallback;
}

const PRIMARY_ACTIONS: ActionId[] = ["confirmation", "reminder", "cancellation-link"];

export function AdminWhatsAppActions({
  appointment,
  customer,
  penalty,
  compact = false,
  onError,
  onActionComplete,
}: AdminWhatsAppActionsProps) {
  const [busyAction, setBusyAction] = useState<ActionId | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const siteUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
  }, []);

  const contact = appointment?.customer ?? customer;
  const pendingPenalty =
    penalty ?? appointment?.penalties?.[0] ?? appointment?.customer.penalties?.[0];

  const actions = useMemo(() => {
    const list: Array<{ id: ActionId; label: string }> = [];

    if (appointment) {
      list.push(
        { id: "confirmation", label: "Confirmación" },
        { id: "reminder", label: "Recordatorio" },
        { id: "cancellation-link", label: "Link cancelación" }
      );
      if (appointment.paymentStatus === "PENDING" || appointment.status === "PENDING_PAYMENT") {
        list.push({ id: "payment-pending", label: "Pago pendiente" });
      }
      if (appointment.paymentStatus === "PAID") {
        list.push({ id: "payment-confirmed", label: "Pago confirmado" });
      }
      if (appointment.status === "CANCELLED") {
        list.push({ id: "cancelled", label: "Cancelación" });
      }
      if (appointment.status === "NO_SHOW") {
        list.push({ id: "no-show", label: "No-show" });
      }
      if (pendingPenalty) {
        list.push({ id: "penalty", label: "Penalización" });
      }
    }

    list.push(
      { id: "rebooking", label: "Reagendar" },
      { id: "general", label: "Contacto" }
    );

    return list;
  }, [appointment, pendingPenalty]);

  async function createCancellationLink() {
    if (!appointment) throw new Error("La cita no está disponible.");
    const res = await fetch(`/api/admin/appointments/${appointment.id}/cancellation-link`, {
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readApiError(res, "No se pudo crear el enlace de cancelación."));
    }
    const data = (await res.json()) as { url: string };
    return data.url;
  }

  async function openAction(action: ActionId) {
    if (!contact?.phone) {
      const message = "El cliente no tiene teléfono para WhatsApp.";
      setLocalError(message);
      onError?.(message);
      return;
    }

    setBusyAction(action);
    setLocalError(null);
    try {
      let message = "";
      if (appointment && action === "confirmation") {
        const cancelLink = await createCancellationLink();
        message = buildAppointmentConfirmationMessage(appointment, {
          cancelLink,
          siteUrl,
        });
      } else if (appointment && action === "reminder") {
        message = buildAppointmentReminderMessage(appointment);
      } else if (appointment && action === "cancellation-link") {
        const cancelLink = await createCancellationLink();
        message = buildCancellationLinkMessage(appointment, cancelLink);
      } else if (appointment && action === "payment-pending") {
        message = buildPaymentPendingMessage(appointment);
      } else if (appointment && action === "payment-confirmed") {
        message = buildPaymentConfirmedMessage(appointment);
      } else if (appointment && action === "cancelled") {
        message = buildAppointmentCancelledMessage(appointment, {
          bookingLink: `${siteUrl}/reservar`,
        });
      } else if (appointment && action === "no-show") {
        message = buildNoShowMessage(appointment, pendingPenalty);
      } else if (action === "penalty") {
        message = buildPendingPenaltyMessage(contact, pendingPenalty);
      } else if (action === "rebooking") {
        message = buildRebookingMessage(contact, { bookingLink: `${siteUrl}/reservar` });
      } else {
        message = buildGeneralContactMessage(contact);
      }

      window.open(buildWhatsAppUrl(contact.phone, message), "_blank", "noopener,noreferrer");
      onActionComplete?.();
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo abrir WhatsApp.";
      setLocalError(message);
      onError?.(message);
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="grid gap-2">
      <div className={compact ? "flex flex-wrap gap-2" : "grid gap-2 sm:grid-cols-2"}>
        {actions.map((action) => {
          const isPrimary = PRIMARY_ACTIONS.includes(action.id);
          const isBusy = busyAction === action.id;
          return (
            <button
              key={action.id}
              type="button"
              className={cn(
                "min-h-0 rounded-xl px-3 py-2 text-xs",
                isPrimary
                  ? "inline-flex items-center justify-center gap-1.5 border border-emerald-300 bg-emerald-50 font-bold text-emerald-800 transition hover:border-emerald-400 hover:bg-emerald-100"
                  : "btn-outline"
              )}
              disabled={Boolean(busyAction)}
              onClick={() => openAction(action.id)}
              title={`Abrir WhatsApp: ${action.label}`}
            >
              <FaWhatsapp aria-hidden className={isPrimary ? "text-emerald-600" : "text-neutral-500"} />
              {isBusy ? "Abriendo…" : action.label}
            </button>
          );
        })}
      </div>
      {localError && !onError && (
        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
          <FiAlertCircle aria-hidden /> {localError}
        </p>
      )}
    </div>
  );
}

export default AdminWhatsAppActions;

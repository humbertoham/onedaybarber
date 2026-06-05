"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiCreditCard,
  FiScissors,
} from "react-icons/fi";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";

const steps = [
  {
    title: "Elige tu servicio",
    description: "Selecciona corte, barba o servicio completo según lo que necesitas.",
    icon: FiScissors,
  },
  {
    title: "Selecciona barbero y horario",
    description: "Elige con quién quieres atenderte y encuentra un espacio cómodo.",
    icon: FiCalendar,
  },
  {
    title: "Confirma tu cita",
    description: "Elige efectivo en barbería o pago en línea con Mercado Pago.",
    icon: FiCheckCircle,
  },
];

export function BookingPreviewSection() {
  return (
    <section className="section surface-cream relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-32 h-72 w-72 rounded-full bg-brand/10 blur-3xl"
      />
      <Container>
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <SectionHeading
            eyebrow="Reservas"
            title="Un flujo claro para reservar sin vueltas."
            description="La experiencia está pensada para que puedas elegir servicio, barbero, fecha, horario, método de pago y confirmar tus datos desde el celular."
          />

          <div className="grid gap-4">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.title}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{ duration: 0.45, delay: index * 0.06 }}
                  className="rounded-3xl border border-stone-200/80 bg-white p-5 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_30px_60px_-32px_rgba(23,23,23,0.4)]"
                >
                  <div className="flex gap-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-neutral-950 to-neutral-800 text-brand-light">
                      <Icon aria-hidden />
                    </span>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-dark">
                        Paso 0{index + 1}
                      </p>
                      <h3 className="mt-1 font-display text-base font-bold text-neutral-950">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-neutral-600">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            <div className="rounded-3xl border border-brand/25 bg-gradient-to-br from-brand-soft/60 to-white p-5">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand text-black shadow-[0_10px_22px_-12px_rgba(208,136,25,0.85)]">
                  <FiCreditCard aria-hidden />
                </span>
                <p className="text-sm leading-6 text-neutral-700">
                  Puedes pagar en efectivo al finalizar tu servicio o iniciar
                  checkout seguro con Mercado Pago. La política de no-show se
                  aplica de forma clara para cuidar el tiempo de todos.
                </p>
              </div>
            </div>

            <Link href="/reservar" className="btn-primary justify-self-start rounded-full px-6">
              Iniciar reserva <FiArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}

export default BookingPreviewSection;

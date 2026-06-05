"use client";

import Link from "next/link";
import { motion, cubicBezier, type Variants } from "framer-motion";
import { FiArrowRight, FiClock } from "react-icons/fi";
import { services } from "@/data/services";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import ServiceIcon from "./ServiceIcon";
import { formatDuration, formatMXNFromCents } from "@/lib/utils";

const EASE = cubicBezier(0.22, 1, 0.36, 1);

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: (index: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: index * 0.05, ease: EASE },
  }),
};

type ServicesSectionProps = {
  showAll?: boolean;
};

export function ServicesSection({ showAll = false }: ServicesSectionProps) {
  const visibleServices = showAll ? services : services.slice(0, 6);

  return (
    <section className="section relative overflow-hidden bg-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-stone-200 to-transparent"
      />
      <Container>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Servicios"
            title={
              <>
                Cortes y barba con{" "}
                <span className="text-gradient-brand">detalle real</span>.
              </>
            }
            description="Servicios pensados para el día a día, ocasiones especiales y clientes que cuidan los detalles."
          />
          {!showAll && (
            <Link
              href="/servicios"
              className="inline-flex items-center gap-2 self-start rounded-full border border-stone-200 bg-white px-5 py-2.5 text-sm font-bold text-neutral-900 transition hover:border-brand hover:text-brand-dark md:self-auto"
            >
              Ver todos
              <FiArrowRight aria-hidden />
            </Link>
          )}
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleServices.map((service, index) => (
            <motion.article
              id={service.slug ?? service.id}
              key={service.id}
              variants={cardVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "-80px" }}
              custom={index}
              className="group relative overflow-hidden rounded-3xl border border-stone-200/80 bg-gradient-to-br from-white via-cream/30 to-white p-5 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.4)] transition hover:-translate-y-0.5 hover:shadow-[0_30px_60px_-32px_rgba(208,136,25,0.45)]"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand/10 blur-2xl opacity-0 transition group-hover:opacity-100"
              />
              <div className="relative flex items-start justify-between gap-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-black shadow-[0_12px_24px_-12px_rgba(208,136,25,0.85)]">
                  <ServiceIcon name={service.icon ?? "scissors"} className="h-5 w-5" />
                </span>
                {service.featured && <span className="badge">Popular</span>}
              </div>
              <h3 className="relative mt-5 font-display text-xl font-bold text-neutral-950">
                {service.name}
              </h3>
              <p className="relative mt-2 min-h-20 text-sm leading-6 text-neutral-600">
                {service.description}
              </p>
              <div className="relative mt-5 flex items-center justify-between gap-3 border-t border-stone-200 pt-4 text-sm">
                <span className="inline-flex items-center gap-1.5 font-bold text-neutral-500">
                  <FiClock aria-hidden className="text-brand-dark" />
                  {formatDuration(service.durationMinutes)}
                </span>
                <span className="font-display text-lg font-bold tabular-nums text-neutral-950">
                  {formatMXNFromCents(service.priceCents)}
                </span>
              </div>
            </motion.article>
          ))}
        </div>
      </Container>
    </section>
  );
}

export default ServicesSection;

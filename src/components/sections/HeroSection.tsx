"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, cubicBezier, type Variants } from "framer-motion";
import {
  FiArrowRight,
  FiCalendar,
  FiClock,
  FiMapPin,
  FiScissors,
  FiStar,
} from "react-icons/fi";
import Container from "@/components/ui/Container";
import { BRAND, CONTACT } from "@/lib/constants";

const EASE = cubicBezier(0.22, 1, 0.36, 1);

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: (index: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, delay: index * 0.08, ease: EASE },
  }),
};

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-neutral-950 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-grid-soft opacity-[0.06]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-[-10%] h-[28rem] w-[28rem] rounded-full bg-brand/25 blur-[140px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-6rem] left-[-8rem] h-[22rem] w-[22rem] rounded-full bg-brand-light/15 blur-[140px]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-white"
      />

      <Container className="relative grid min-h-[calc(100svh-5rem)] gap-10 pb-20 pt-12 md:grid-cols-[1.05fr_0.95fr] md:items-center md:pt-16">
        <div>
          <motion.span
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={0}
            className="eyebrow eyebrow-dark"
          >
            <FiStar aria-hidden />
            Barbería moderna · raíz de barrio
          </motion.span>
          <motion.h1
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={1}
            className="mt-6 max-w-4xl font-display text-5xl font-bold leading-[1.02] tracking-tight md:text-7xl"
          >
            Tu corte, tu estilo,{" "}
            <span className="text-gradient-brand">tu momento</span>. ONE DAY llegó.
          </motion.h1>
          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={2}
            className="mt-6 max-w-2xl text-base leading-8 text-white/70 md:text-lg"
          >
            Agenda tu cita con barberos profesionales, atención cercana y una
            experiencia auténtica. Aquí el oficio se trabaja con disciplina,
            humildad y respeto por cada cliente.
          </motion.p>
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={3}
            className="mt-8 flex flex-col gap-3 sm:flex-row"
          >
            <Link href="/reservar" className="btn-primary h-12 rounded-full px-6 text-sm">
              <FiCalendar aria-hidden />
              Reservar cita
            </Link>
            <Link
              href="/servicios"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 text-sm font-bold text-white transition hover:border-white/30 hover:bg-white/10"
            >
              Ver servicios
              <FiArrowRight aria-hidden />
            </Link>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={4}
            className="mt-10 grid gap-3 text-sm text-white/70 sm:grid-cols-2"
          >
            <div className="inline-flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <FiClock className="text-brand-light" aria-hidden />
              {CONTACT.schedule}
            </div>
            <div className="inline-flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <FiMapPin className="text-brand-light" aria-hidden />
              {CONTACT.address}
            </div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.75, ease: EASE }}
          className="relative"
        >
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(160deg,rgba(208,136,25,0.95)_0%,rgba(20,20,20,0.7)_45%,rgba(0,0,0,0.95)_100%)] p-5 shadow-[0_60px_140px_-50px_rgba(208,136,25,0.6)] md:p-8">
            <div className="flex min-h-[28rem] flex-col justify-between rounded-2xl border border-white/10 bg-black/40 p-6 backdrop-blur">
              <div className="flex items-center justify-between gap-4">
                <Image
                  src={BRAND.logoPath}
                  alt="Logo de ONE DAY Barbería"
                  width={128}
                  height={128}
                  priority
                  className="rounded-2xl shadow-[0_22px_60px_-30px_rgba(0,0,0,0.85)] ring-1 ring-white/10"
                />
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/60">
                    ONE DAY
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-brand/40 bg-brand/15 px-2.5 py-1 text-[11px] font-bold text-brand-light">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-light" />
                    Agenda activa
                  </p>
                </div>
              </div>

              <div>
                <p className="max-w-md font-display text-2xl font-bold leading-tight md:text-4xl">
                  Disciplina, fe y constancia convertidas en experiencia.
                </p>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {[
                    { label: "Corte", icon: FiScissors },
                    { label: "Barba", icon: FiStar },
                    { label: "Fade", icon: FiScissors },
                  ].map(({ label, icon: Icon }) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-bold backdrop-blur transition hover:border-white/20 hover:bg-white/15"
                    >
                      <Icon className="mb-2 text-brand-light" aria-hidden />
                      {label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}

export default HeroSection;

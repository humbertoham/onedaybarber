import Image from "next/image";
import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { BRAND } from "@/lib/constants";

export function AboutSection() {
  return (
    <section className="section bg-white">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div className="surface-dark relative overflow-hidden rounded-3xl border border-white/10 p-8 text-white shadow-[0_40px_120px_-40px_rgba(0,0,0,0.6)]">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand/20 blur-3xl"
            />
            <Image
              src={BRAND.logoPath}
              alt="Logo de ONE DAY Barbería"
              width={160}
              height={160}
              className="relative rounded-3xl ring-1 ring-white/10"
            />
            <p className="relative mt-10 font-display text-3xl font-bold leading-tight md:text-5xl">
              Lo que un día fue idea, hoy se trabaja con{" "}
              <span className="text-gradient-brand">manos firmes</span>.
            </p>
            <p className="relative mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-light">
              {BRAND.tagline}
            </p>
          </div>

          <div>
            <SectionHeading
              eyebrow="Historia"
              title="ONE DAY nació del esfuerzo de hacerlo realidad."
              description="Empezó como ese 'algún día' que muchos guardan en silencio. Con disciplina, fe, resiliencia y amor por el oficio, ese día se convirtió en una barbería real: cercana, humilde y con ganas de crecer bien."
            />
            <p className="mt-5 leading-7 text-neutral-600">
              La meta es sencilla: que cada cliente salga con un buen corte y con
              la sensación de haber sido atendido con respeto. Premium no significa
              frío. Para ONE DAY significa detalle, puntualidad, limpieza y trato
              humano.
            </p>
            <Link
              href="/nosotros"
              className="mt-7 inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-5 py-2.5 text-sm font-bold text-neutral-900 transition hover:border-brand hover:text-brand-dark"
            >
              Conocer la historia
              <FiArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}

export default AboutSection;

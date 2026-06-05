import {
  FiAward,
  FiHeart,
  FiShield,
  FiSun,
  FiTarget,
  FiUsers,
} from "react-icons/fi";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";

const values = [
  { label: "Respeto", icon: FiShield },
  { label: "Disciplina", icon: FiTarget },
  { label: "Humildad", icon: FiSun },
  { label: "Resiliencia", icon: FiAward },
  { label: "Vínculo humano", icon: FiUsers },
  { label: "Pasión por el oficio", icon: FiHeart },
];

export function ValuesSection() {
  return (
    <section className="section relative overflow-hidden bg-neutral-950 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/3 h-96 w-96 rounded-full bg-brand/15 blur-[140px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-grid-soft opacity-[0.05]"
      />
      <Container className="relative">
        <SectionHeading
          tone="dark"
          eyebrow="Valores"
          title="Una barbería con carácter y corazón."
          description="ONE DAY crece con valores que se notan en el trato, en la silla y en la forma de honrar el tiempo de cada persona."
        />
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {values.map(({ label, icon: Icon }) => (
            <div
              key={label}
              className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:-translate-y-0.5 hover:border-brand/40 hover:bg-white/[0.07]"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand/30 to-brand/0 text-brand-light ring-1 ring-brand/30 transition group-hover:ring-brand/50">
                <Icon aria-hidden />
              </span>
              <p className="font-display text-lg font-bold leading-tight">
                {label}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

export default ValuesSection;

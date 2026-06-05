import { FiStar } from "react-icons/fi";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";

const testimonials = [
  {
    name: "Cliente frecuente",
    text: "Aquí irán testimonios reales cuando ONE DAY los autorice.",
  },
  {
    name: "Comunidad ONE DAY",
    text: "La intención es mostrar experiencias auténticas, sin inventar reseñas ni calificaciones.",
  },
  {
    name: "Nuevo cliente",
    text: "Buen trato, puntualidad y detalle serán los ejes de esta sección en producción.",
  },
];

export function TestimonialsSection() {
  return (
    <section className="section bg-white">
      <Container>
        <SectionHeading
          eyebrow="Comunidad"
          title="La confianza se gana corte por corte."
          description="Espacio preparado para testimonios reales, reseñas verificadas o historias de clientes."
          align="center"
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {testimonials.map((item) => (
            <figure
              key={item.name}
              className="relative overflow-hidden rounded-3xl border border-stone-200/80 bg-gradient-to-br from-cream/40 via-white to-white p-6 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.3)]"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-brand/10 blur-2xl"
              />
              <div className="relative flex gap-1 text-brand">
                {Array.from({ length: 5 }).map((_, i) => (
                  <FiStar key={i} className="fill-brand text-brand" aria-hidden />
                ))}
              </div>
              <blockquote className="relative mt-4 text-sm leading-7 text-neutral-700">
                “{item.text}”
              </blockquote>
              <figcaption className="relative mt-5 text-sm font-bold text-neutral-950">
                {item.name}
              </figcaption>
            </figure>
          ))}
        </div>
      </Container>
    </section>
  );
}

export default TestimonialsSection;

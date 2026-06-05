import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { FiArrowRight } from "react-icons/fi";
import Container from "@/components/ui/Container";
import { BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Nosotros | ONE DAY Barbería",
  description:
    "La historia, misión, visión y valores de ONE DAY Barbería: disciplina, fe, oficio y comunidad.",
};

const timeline = [
  {
    title: "La idea",
    text: "ONE DAY nació como una frase de bachillerato: un algún día que se quedó grabado y empezó a tomar forma.",
  },
  {
    title: "Los primeros cortes",
    text: "Un viaje a Estados Unidos y el primer contacto con un fade en casa, gracias a Tony, despertaron el camino del oficio.",
  },
  {
    title: "La apertura",
    text: "A los 18 años abrió ONE DAY Barbería, con recursos limitados, pocos espejos y una determinación enorme.",
  },
  {
    title: "La formación",
    text: "La barbería permitió crecer, estudiar administración de empresas y avanzar hasta una maestría en mercadotecnia.",
  },
  {
    title: "La enseñanza",
    text: "El oficio trascendió el sillón: capacitaciones, formación de nuevos barberos e instrucción en ICATECH.",
  },
  {
    title: "Lo que viene",
    text: "ONE DAY entra en una etapa de expansión, productos propios y una marca más fuerte sin perder el barrio.",
  },
];

const values = [
  {
    title: "Respeto",
    text: "Valoramos el tiempo, la confianza y la individualidad de cada persona.",
  },
  {
    title: "Servicio al cliente",
    text: "Cuidamos cada detalle para que la visita sea cómoda, profesional y memorable.",
  },
  {
    title: "Vínculo humano",
    text: "Nuestros clientes son parte de la comunidad ONE DAY, no solo una cita en agenda.",
  },
  {
    title: "Disciplina",
    text: "El crecimiento se construye con trabajo constante y compromiso diario.",
  },
  {
    title: "Humildad",
    text: "Crecemos con los pies en la tierra y memoria clara de nuestros orígenes.",
  },
  {
    title: "Resiliencia",
    text: "Cada reto nos ha hecho más fuertes y más conscientes del camino.",
  },
  {
    title: "Pasión por el oficio",
    text: "Amamos la barbería y eso se nota en cada corte, detalle y conversación.",
  },
  {
    title: "Fe",
    text: "Creemos en el propósito, en el esfuerzo y en que todo tiene sentido en el camino.",
  },
  {
    title: "Solidaridad",
    text: "Compartimos conocimiento y abrimos oportunidades dentro y fuera del oficio.",
  },
];

export default function NosotrosPage() {
  return (
    <>
      <section className="bg-neutral-950 py-20 text-white md:py-28">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div>
              <p className="text-xs font-black uppercase text-brand">
                Nuestra historia
              </p>
              <h1 className="mt-4 max-w-4xl text-5xl font-black leading-tight md:text-7xl">
                ONE DAY no nació como un negocio. Nació como un algún día.
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-white/75">
                Una frase sencilla se convirtió en mentalidad: disciplina,
                esfuerzo, fe y constancia hasta ver que lo que parecía lejano
                podía hacerse real.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/reservar" className="btn-primary">
                  Reservar cita
                  <FiArrowRight aria-hidden />
                </Link>
                <Link href="/servicios" className="btn-outline border-white/20 bg-white text-neutral-950">
                  Ver servicios
                </Link>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-8">
              <div className="mx-auto grid max-w-xs place-items-center rounded-2xl bg-brand p-8 shadow-[0_24px_80px_-40px_rgba(208,136,25,0.9)]">
                <Image
                  src={BRAND.logoPath}
                  alt="Logo de ONE DAY Barbería"
                  width={260}
                  height={260}
                  className="h-auto w-full"
                  priority
                />
              </div>
              <blockquote className="mt-8 border-l-4 border-brand pl-5 text-xl font-black leading-8">
                Ese “algún día” ya llegó. Y lo que viene, es aún más grande.
              </blockquote>
            </div>
          </div>
        </Container>
      </section>

      <section className="section bg-cream">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-xs font-black uppercase text-brand-dark">Origen</p>
              <h2 className="mt-3 text-4xl font-black text-neutral-950 md:text-5xl">
                De una frase a un oficio de vida.
              </h2>
            </div>
            <div className="grid gap-5 text-lg leading-8 text-neutral-700">
              <p>
                Durante el bachillerato técnico, cuando los recursos eran
                limitados pero las ganas eran muchas, apareció una frase que se
                quedó sin hacer ruido: <b>ONE DAY</b>. Yuren González, Bates,
                llegó con un diseño de lettering que parecía simple, pero
                conectó con algo profundo.
              </p>
              <p>
                Esa frase hablaba de cambio, metas y sueños que podían hacerse
                realidad con voluntad, trabajo y la ayuda de Dios. Poco después,
                un viaje a Estados Unidos marcó otro antes y después: Tony mostró
                por primera vez lo que era un corte fade. No fue en una barbería
                de lujo. Fue en casa. Fue real, cercano y suficiente.
              </p>
              <p>
                La primera máquina llegó antes de saber todo lo que venía. En
                Chihuahua empezaron los cortes entre amigos, aprendiendo con
                práctica, decisión y muchas horas de oficio. Hoy ese camino suma
                más de 12 años.
              </p>
              <p>
                A los 18 años, ONE DAY Barbería abrió sus puertas. No había
                grandes instalaciones ni equipo completo. Hubo momentos de
                compartir lo poco que se tenía. Pero había algo más fuerte que
                cualquier limitación: la determinación de salir adelante.
              </p>
            </div>
          </div>
        </Container>
      </section>

      <section className="section bg-white">
        <Container>
          <div className="max-w-3xl">
            <p className="text-xs font-black uppercase text-brand-dark">Camino</p>
            <h2 className="mt-3 text-4xl font-black text-neutral-950 md:text-5xl">
              Lo que se construye con constancia deja raíz.
            </h2>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {timeline.map((item, index) => (
              <article key={item.title} className="rounded-2xl border border-stone-200 bg-cream p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-neutral-950 text-sm font-black text-white">
                  {index + 1}
                </span>
                <h3 className="mt-5 text-xl font-black text-neutral-950">
                  {item.title}
                </h3>
                <p className="mt-3 leading-7 text-neutral-600">{item.text}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="section bg-neutral-950 text-white">
        <Container>
          <div className="grid gap-5 lg:grid-cols-2">
            <article className="rounded-2xl border border-white/10 bg-white/5 p-7">
              <p className="text-xs font-black uppercase text-brand">Misión</p>
              <h2 className="mt-3 text-3xl font-black">Servicio con técnica y corazón.</h2>
              <p className="mt-4 leading-8 text-white/75">
                Brindar servicios de barbería con alto nivel técnico y atención
                personalizada, creando un espacio donde cada persona se sienta
                respetada, escuchada y valorada.
              </p>
              <p className="mt-4 leading-8 text-white/75">
                Cada visita debe ir más allá de un corte: confianza, cercanía y
                un vínculo real basado en disciplina, pasión por el oficio y
                compromiso con la calidad.
              </p>
            </article>
            <article className="rounded-2xl border border-white/10 bg-white/5 p-7">
              <p className="text-xs font-black uppercase text-brand">Visión</p>
              <h2 className="mt-3 text-3xl font-black">Crecer sin perder el origen.</h2>
              <p className="mt-4 leading-8 text-white/75">
                Consolidar a ONE DAY Barbería como una marca referente dentro y
                fuera de la comunidad, elevando el estándar del servicio y
                llevando nuestra esencia a nuevos niveles.
              </p>
              <p className="mt-4 leading-8 text-white/75">
                Crecer como empresa, formar talento y expandir presencia sin
                perder valores, barrio, memoria ni la mentalidad que nos trajo
                hasta aquí.
              </p>
            </article>
          </div>
        </Container>
      </section>

      <section className="section bg-cream">
        <Container>
          <div className="max-w-3xl">
            <p className="text-xs font-black uppercase text-brand-dark">Valores</p>
            <h2 className="mt-3 text-4xl font-black text-neutral-950 md:text-5xl">
              La forma de trabajar también es parte del corte.
            </h2>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {values.map((value) => (
              <article key={value.title} className="rounded-2xl border border-stone-200 bg-white p-6">
                <h3 className="text-xl font-black text-neutral-950">{value.title}</h3>
                <p className="mt-3 leading-7 text-neutral-600">{value.text}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="section bg-white">
        <Container>
          <div className="rounded-2xl bg-brand p-8 text-black md:p-12">
            <p className="text-xs font-black uppercase">Disciplina, fe y constancia</p>
            <h2 className="mt-3 max-w-3xl text-4xl font-black md:text-6xl">
              Ese algún día ya llegó. Agenda tu próxima visita.
            </h2>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-black/75">
              ONE DAY representa a quienes empiezan con poco, pero con la
              mentalidad de construir algo grande.
            </p>
            <Link href="/reservar" className="btn-outline mt-7 bg-white">
              Reservar cita
              <FiArrowRight aria-hidden />
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}

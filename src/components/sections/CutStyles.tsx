import Link from "next/link";
import { FiArrowUpRight } from "react-icons/fi";
import Container from "@/components/ui/Container";
import ServicePhoto from "@/components/ui/ServicePhoto";
import type { HaircutStyle } from "@/lib/types";

export default function CutStyles({ haircuts, bookableIds = [], standalone = false }: {
  haircuts: HaircutStyle[]; bookableIds?: string[]; standalone?: boolean;
}) {
  if (!standalone && !haircuts.length) return null;
  const Heading = standalone ? "h1" : "h2";
  const StyleHeading = standalone ? "h2" : "h3";
  const visible = standalone ? haircuts : haircuts.slice(0, 3);
  return <section className="section cuts-section" aria-labelledby="cut-styles">
    <Container>
      <header className="commercial-section-header">
        <div>
          <Heading id="cut-styles" className={standalone ? "page-title" : "section-title"}>
            {standalone ? "Cortes para tomar de referencia" : "Ideas para tu próximo corte"}
          </Heading>
          <p className="commercial-lead">Fíjate en el largo, el contorno y la textura. Lleva una referencia para explicar el corte que quieres.</p>
        </div>
        <Link href={standalone ? "/calendario" : "/cortes"} className="text-link">
          {standalone ? "Consultar horarios" : "Ver estilos de corte"} <FiArrowUpRight aria-hidden="true" />
        </Link>
      </header>
      {visible.length ? <div className="cuts-grid">
        {visible.map((style) => <article key={style.id} className="cut-tile">
          {style.imageUrl && <figure className="bg-cream">
            <ServicePhoto url={style.imageUrl} alt={style.photoAlt ?? ""} className="cut-catalog-image" />
            {style.illustrative && <figcaption className="px-4 py-2 text-xs text-muted">
              {style.imageCredit?.synthetic ? "Referencia ilustrada con IA" : "Referencia de estilo"}
              {style.imageCredit && <> · <a className="underline" href={style.imageCredit.source}>{style.imageCredit.name}</a>
                {" · "}<a className="underline" href={style.imageCredit.license}>{style.imageCredit.label}</a> · Adaptada para la web</>}
            </figcaption>}
          </figure>}
          <div className="cut-copy">
            <StyleHeading className="text-2xl font-bold">{style.name}</StyleHeading>
            <p className="mt-2 text-sm leading-relaxed text-muted">{style.description}</p>
            {standalone && <p className="mt-2 text-sm leading-relaxed">{style.characteristics}</p>}
            {standalone && style.service && <Link
              href={bookableIds.includes(style.service.id) ? "/reservar?servicio=" + encodeURIComponent(style.service.id) : "/servicios#" + style.service.id}
              className="text-link mt-3">{style.service.name} <FiArrowUpRight aria-hidden="true" /></Link>}
          </div>
        </article>)}
      </div> : <p className="rounded-sm border border-border p-4 text-muted">Por el momento no hay estilos publicados.</p>}
    </Container>
  </section>;
}

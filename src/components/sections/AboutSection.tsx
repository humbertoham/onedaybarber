import Link from "next/link";
import { FiArrowUpRight } from "react-icons/fi";
import type { EditorialPhoto } from "@/data/editorialPhotos";
import Container from "@/components/ui/Container";
import EditorialImage from "@/components/ui/EditorialImage";

export const storyIntro = "En el bachillerato, un diseño de letras de Yuren González, Bates, le puso nombre a una idea que todavía no tenía local. Ese «algún día» terminó en una barbería de Chihuahua.";

export default function AboutSection({ photo }: { photo: EditorialPhoto }) {
  return <section className="section story-feature" aria-labelledby="titulo-historia">
    <Container className="story-layout">
      <EditorialImage photo={photo} className="story-photo" sizes="(max-width: 767px) 94vw, 45vw" />
      <div>
        <h2 id="titulo-historia" className="section-title">De una palabra<br /> al primer sillón.</h2>
        <p className="commercial-lead">{storyIntro}</p>
        <p className="mt-3 max-w-prose text-muted">Después llegaron la primera máquina y los cortes entre amigos. Esa práctica dio paso a un local con pocos espejos y, con el tiempo, a compartir el oficio con otros barberos.</p>
        <Link href="/nosotros" className="btn-outline mt-5">Conoce nuestra historia <FiArrowUpRight aria-hidden="true" /></Link>
      </div>
    </Container>
  </section>;
}

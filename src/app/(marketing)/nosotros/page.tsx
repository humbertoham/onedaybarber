import Container from "@/components/ui/Container";
import EditorialImage from "@/components/ui/EditorialImage";
import { resolveEditorialPhoto } from "@/data/editorialPhotos";
import { getSitePhotos } from "@/lib/site-photos";
import { storyIntro } from "@/components/sections/AboutSection";
import { BookingCallout } from "@/components/sections/VisitExperience";
import { publicMetadata } from "@/lib/site";

export const metadata = publicMetadata("/nosotros", "Nuestra historia", "Cómo nació ONE DAY Barbería y cómo sus primeros cortes en Chihuahua se convirtieron en un oficio.");

const chapters = [
  {
    title: "El primer corte",
    text: "Durante un viaje a Estados Unidos, Tony nos mostró por primera vez un corte degradado. Fue en casa. Después llegó la primera máquina y, de vuelta en Chihuahua, empezamos a cortarles el cabello a los amigos.",
  },
  {
    title: "Abrir la barbería",
    text: "A los 18 años, ONE DAY abrió sus puertas con pocos espejos y equipo prestado. La barbería nos permitió seguir estudiando y aprender a sostener un negocio al mismo tiempo que afinábamos el oficio.",
  },
  {
    title: "Compartir el oficio",
    text: "El trabajo también nos llevó a capacitar a otros barberos y a dar clases en el ICATECH. Compartir lo aprendido sigue siendo parte de la historia de ONE DAY.",
  },
];

export default async function NosotrosPage() {
  const photos = await getSitePhotos();
  const photo = resolveEditorialPhoto("story", photos);
  return <>
    <section className="section">
      <Container>
        <article>
          <div className="story-layout story-intro">
            <header>
              <h1 className="page-title">Nuestra historia</h1>
              <p className="history-lead">{storyIntro}</p>
            </header>
            <EditorialImage photo={photo} className="story-photo" sizes="(max-width: 767px) 94vw, 50vw" preload />
          </div>
          <div className="history-chapters">
            {chapters.map(({ title, text }) => <section key={title} className="history-chapter">
              <h2 className="text-xl font-bold">{title}</h2>
              <p className="max-w-prose leading-relaxed text-muted">{text}</p>
            </section>)}
          </div>
        </article>
      </Container>
    </section>
    <BookingCallout photo={resolveEditorialPhoto("booking-cta", photos)} />
  </>;
}

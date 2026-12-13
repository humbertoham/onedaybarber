import Link from "next/link";
import { privateRobots } from "@/lib/site";
import Container from "@/components/ui/Container";

export const metadata = { title: "Acceso restringido", robots: privateRobots };

export default function NoAutorizadoPage() {
  return (
    <section className="section">
      <Container>
        <h1 className="page-title">Acceso restringido</h1>
        <p className="mt-5 text-muted">Tu cuenta no tiene permiso para abrir esta página.</p>
        <Link className="text-link mt-5" href="/">Volver al inicio</Link>
      </Container>
    </section>
  );
}

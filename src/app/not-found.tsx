import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";
import BrandLink from "@/components/layout/BrandLink";
import Container from "@/components/ui/Container";
import { privateRobots } from "@/lib/site";

export const metadata = { title: "Página no encontrada", robots: privateRobots };

export default function NotFound() {
  return <main className="section">
    <Container>
      <BrandLink />
      <h1 className="page-title mt-8">Página no encontrada</h1>
      <p className="mt-5 text-muted">Vuelve al inicio para explorar los servicios o reservar una cita.</p>
      <Link href="/" className="text-link mt-4">Volver al inicio <FiArrowRight aria-hidden="true" /></Link>
    </Container>
  </main>;
}

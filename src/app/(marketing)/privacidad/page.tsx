import Link from "next/link";
import { CONTACT } from "@/lib/constants";
import { publicMetadata } from "@/lib/site";

export const metadata = publicMetadata("/privacidad", "Aviso de privacidad", "Conoce cómo ONE DAY Barbería usa datos personales para reservas, pagos y atención al cliente.");

const UPDATED_AT = "5 de diciembre de 2026";

const sections = [
  {
    title: "Datos que recopilamos",
    items: [
      "Nombre completo y teléfono.",
      "Servicio, barbero, fecha, horario y notas de la cita.",
      "Estado de pago, historial de citas, cancelaciones e inasistencias.",
      "Tokens seguros de cancelación, almacenados como hash para validar enlaces.",
    ],
  },
  {
    title: "Para qué los usamos",
    items: [
      "Gestionar reservas y confirmar disponibilidad.",
      "Dar seguimiento a pagos, cambios o cancelaciones.",
      "Contactarte por temas relacionados con tu cita.",
      "Registrar inasistencias.",
    ],
  },
  {
    title: "Pagos",
    items: [
      "El pago se realiza en efectivo en la barbería.",
      "Guardamos estados de pago y referencias necesarias para conciliar citas.",
    ],
  },
  {
    title: "Seguridad y conservación",
    items: [
      "El acceso administrativo debe estar protegido por autenticación.",
      "Conservamos datos mientras sean útiles para operación, historial de servicio o cumplimiento.",
      "Evitamos recolectar información que no sea necesaria para la cita.",
    ],
  },
];

export default function PrivacidadPage() {
  return (
    <section className="section">
      <div className="container-app">
        <div className="max-w-3xl">
          <h1 className="page-title">
            Aviso de privacidad
          </h1>
          <p className="mt-3 text-sm text-muted">
            Última actualización: {UPDATED_AT}
          </p>
          <p className="mt-5 leading-7 text-muted">
            Este aviso explica de forma simple cómo usamos la información que
            compartes al reservar en ONE DAY Barbería. Conserva en privado el enlace para gestionar tu cita.
          </p>
        </div>

        <div className="mt-9 max-w-3xl divide-y divide-border border-y border-border">
          {sections.map((section) => (
            <article
              key={section.title}
              className="py-5"
            >
              <h2 className="text-xl font-semibold">
                {section.title}
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
                {section.items.map((item) => (
                  <li key={item} className="leading-7">
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="mt-7 max-w-3xl">
          <h2 className="text-xl font-semibold">Derechos y contacto</h2>
          <p className="mt-3 leading-7 text-muted">
            Para solicitudes relacionadas con tus datos, escribe a{" "}
            <a href={`mailto:${CONTACT.email}`} className="font-bold underline">
              {CONTACT.email}
            </a>{" "}
            o visita{" "}
            <Link href="/contacto" className="font-bold underline">
              contacto
            </Link>
            .
          </p>
        </div>
      </div>
    </section>
  );
}

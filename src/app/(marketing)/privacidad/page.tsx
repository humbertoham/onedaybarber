import Link from "next/link";
import { CONTACT } from "@/lib/constants";

export const metadata = {
  title: "Aviso de Privacidad | ONE DAY Barbería",
  description:
    "Conoce cómo ONE DAY Barbería usa datos personales para reservas, pagos y atención al cliente.",
};

const UPDATED_AT = "8 de mayo de 2026";

const sections = [
  {
    title: "Datos que recopilamos",
    items: [
      "Nombre completo, teléfono y correo electrónico opcional.",
      "Servicio, barbero, fecha, horario y notas de la cita.",
      "Estado de pago, historial de citas, cancelaciones y no-show.",
      "Tokens seguros de cancelación, almacenados como hash para validar enlaces.",
    ],
  },
  {
    title: "Para qué los usamos",
    items: [
      "Gestionar reservas y confirmar disponibilidad.",
      "Dar seguimiento a pagos, cambios o cancelaciones.",
      "Contactarte por temas relacionados con tu cita.",
      "Aplicar reglas internas de no-show de forma justa y revisable.",
    ],
  },
  {
    title: "Pagos",
    items: [
      "Los pagos en línea se procesan por Mercado Pago.",
      "ONE DAY no almacena datos completos de tarjeta.",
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
    <section className="section bg-white">
      <div className="container-app">
        <div className="max-w-3xl">
          <p className="text-xs font-black uppercase text-brand-dark">Privacidad</p>
          <h1 className="mt-3 text-4xl font-black text-neutral-950">
            Aviso de Privacidad
          </h1>
          <p className="mt-3 text-sm text-neutral-500">
            Última actualización: {UPDATED_AT}
          </p>
          <p className="mt-5 leading-7 text-neutral-600">
            Este aviso explica de forma simple cómo usamos la información que
            compartes al reservar en ONE DAY Barbería. Debe validarse legalmente
            antes de producción.
          </p>
        </div>

        <div className="mt-10 grid gap-4">
          {sections.map((section) => (
            <article
              key={section.title}
              className="rounded-2xl border border-stone-200 bg-cream p-6"
            >
              <h2 className="text-xl font-black text-neutral-950">
                {section.title}
              </h2>
              <ul className="mt-4 grid gap-2 text-neutral-600">
                {section.items.map((item) => (
                  <li key={item} className="leading-7">
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-stone-200 bg-white p-6">
          <h2 className="text-xl font-black text-neutral-950">Derechos y contacto</h2>
          <p className="mt-3 leading-7 text-neutral-600">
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

        {/* TODO Phase 6: legal review before production launch. */}
      </div>
    </section>
  );
}

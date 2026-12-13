"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <section className="section surface-cream"><div className="container-app space-y-4">
    <h1 className="font-display text-3xl font-bold">No se pudo cargar la página</h1>
    <button className="btn-primary rounded-full" onClick={reset}>Volver a intentar</button>
  </div></section>;
}

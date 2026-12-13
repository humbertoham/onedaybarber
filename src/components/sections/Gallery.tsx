"use client";

import { useState } from "react";
import { FiMaximize2 } from "react-icons/fi";
import Container from "@/components/ui/Container";
import EditorialImage from "@/components/ui/EditorialImage";
import Modal from "@/components/ui/Modal";
import type { EditorialPhoto } from "@/data/editorialPhotos";

export default function Gallery({ photos }: { photos: EditorialPhoto[] }) {
  const [open, setOpen] = useState<EditorialPhoto>();
  if (!photos.length) return null;
  return <section className="section gallery-section" aria-labelledby="gallery-title">
    <Container>
      <header className="commercial-section-header">
        <div><h2 id="gallery-title" className="section-title">Galería de barbería</h2>
          <p className="commercial-lead">El sillón, las herramientas y el trabajo de cerca.</p></div>
      </header>
      <div className="gallery-grid">
        {photos.map((photo) => <div className="gallery-tile" key={photo.src}>
          <EditorialImage photo={photo} className="gallery-photo" sizes="(max-width: 639px) 94vw, 35vw" />
          <button type="button" aria-label={"Ampliar imagen: " + photo.alt} onClick={() => setOpen(photo)}><FiMaximize2 aria-hidden="true" /></button>
        </div>)}
      </div>
      {open && <Modal open title="Vista de la galería" onClose={() => setOpen(undefined)}>
        <EditorialImage photo={open} className="gallery-preview" sizes="(max-width: 640px) 92vw, 540px" />
      </Modal>}
    </Container>
  </section>;
}

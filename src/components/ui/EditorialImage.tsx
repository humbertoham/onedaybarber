import Image from "next/image";
import type { EditorialPhoto } from "@/data/editorialPhotos";

export default function EditorialImage({ photo, sizes, className = "", preload = false }: {
  photo: EditorialPhoto;
  sizes: string;
  className?: string;
  preload?: boolean;
}) {
  return <figure className={"editorial-image " + className}>
    <Image src={photo.src} alt={photo.alt} sizes={sizes} fill preload={preload}
      unoptimized={!photo.illustrative} className="object-cover" />
    {photo.illustrative && <figcaption>Imagen ilustrativa</figcaption>}
  </figure>;
}

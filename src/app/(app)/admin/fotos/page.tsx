import AdminHeader from "@/components/admin/AdminHeader";
import AdminSitePhotos from "@/components/admin/AdminSitePhotos";

export default function PhotosPage() {
  return <>
    <AdminHeader title="Fotografías del sitio" description="Sube fotos de la barbería para reemplazar las referencias visuales de la portada, los cortes y la galería." />
    <AdminSitePhotos />
  </>;
}

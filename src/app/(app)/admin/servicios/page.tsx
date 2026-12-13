import AdminServicesClient from "@/components/admin/AdminServicesClient";
import AdminHeader from "@/components/admin/AdminHeader";

export default function Page() {
  return <><AdminHeader title="Servicios" description="Todas las citas duran 60 minutos." /><AdminServicesClient /></>;
}

import AdminHeader from "@/components/admin/AdminHeader";
import AdminCustomers from "@/components/admin/AdminCustomers";

export default function CustomersPage() {
  return <>
    <AdminHeader title="Clientes" description="Consulta los datos de contacto y abre la reservación para corregir un nombre o teléfono." />
    <AdminCustomers />
  </>;
}

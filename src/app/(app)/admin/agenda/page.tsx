import AdminAgendaClient from "@/components/admin/AdminAgendaClient";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminPageFrame from "@/components/admin/AdminPageFrame";

type Props = {
  searchParams: Promise<{ date?: string }>;
};

export default async function AdminAgendaPage({ searchParams }: Props) {
  const params = await searchParams;

  return (
    <AdminPageFrame>
      <AdminHeader
        title="Agenda diaria"
        description="Vista operativa para atender el dia: citas, bloqueos, WhatsApp manual y cliente presencial."
      />
      <AdminAgendaClient initialDate={params.date} />
    </AdminPageFrame>
  );
}

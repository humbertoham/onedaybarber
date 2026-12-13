import ManageAppointment from "@/components/booking/ManageAppointment";
import { privateRobots } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reservación", robots: privateRobots };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <ManageAppointment token={(await params).token} confirm />;
}

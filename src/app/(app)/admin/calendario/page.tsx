import AdminCalendarClient from "@/components/admin/AdminCalendarClient";
import AdminHeader from "@/components/admin/AdminHeader";
import { getTodayInputValue } from "@/lib/utils";

export default function Page() {
  return <><AdminHeader title="Calendario" /><AdminCalendarClient today={getTodayInputValue()} /></>;
}

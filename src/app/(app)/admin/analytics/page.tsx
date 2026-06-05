import AdminAnalyticsClient from "@/components/admin/AdminAnalyticsClient";
import AdminPageFrame from "@/components/admin/AdminPageFrame";

export const dynamic = "force-dynamic";

export default function AdminAnalyticsPage() {
  return (
    <AdminPageFrame>
      <AdminAnalyticsClient />
    </AdminPageFrame>
  );
}

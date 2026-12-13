import { permanentRedirect } from "next/navigation";
import { privateRobots } from "@/lib/site";

export const metadata = { robots: privateRobots };

export default async function LegacyLogin({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  permanentRedirect(typeof next === "string" ? "/admin/login?next=" + encodeURIComponent(next) : "/admin/login");
}

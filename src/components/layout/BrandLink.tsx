import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@/lib/constants";

export default function BrandLink({ href = "/", onNavigate }: { href?: string; onNavigate?: () => void }) {
  return (
    <Link href={href} onNavigate={onNavigate} className="inline-flex w-fit shrink-0 items-center gap-2.5">
      <Image src="/icon.png" width={37} height={37} alt="" />
      <span className="grid gap-1 leading-none">
        <span className="text-[1.05rem] font-extrabold tracking-[-.06em]">{BRAND.shortName}</span>{" "}
        <span className="text-[.57rem] font-bold tracking-[.19em]">BARBERÍA</span>
      </span>
    </Link>
  );
}

import { NextRequest, NextResponse } from "next/server";
import { prisma, requireAdmin } from "../_utils";
import { getTodayInputValue } from "@/lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req); if (auth) return auth;

  const { searchParams } = new URL(req.url);
  const days = Number(searchParams.get("days") ?? 30);

  const users = await prisma.user.findMany({
    select:{ id:true, name:true, email:true, dateOfBirth:true }
  });

  const [todayYear, todayMonthRaw, todayDateRaw] = getTodayInputValue()
    .split("-")
    .map(Number);
  const todayMonth = todayMonthRaw - 1;
  const todayDate = todayDateRaw;
  const todayUtc = new Date(Date.UTC(todayYear, todayMonth, todayDate));

  const todayList = users.filter(u=>{
    if (!u.dateOfBirth) return false;
    const d = new Date(u.dateOfBirth);
    return d.getUTCMonth()===todayMonth && d.getUTCDate()===todayDate;
  });

  // próximos N días (solo mes/día, ignora año)
  const upcoming: { user:any; date:string }[] = [];
  for (const u of users) {
    if (!u.dateOfBirth) continue;
    const dob = new Date(u.dateOfBirth);
    // próximo cumpleaños en este año o el siguiente
    let next = new Date(Date.UTC(todayYear, dob.getUTCMonth(), dob.getUTCDate()));
    if (next <= todayUtc) {
      next = new Date(Date.UTC(todayYear + 1, dob.getUTCMonth(), dob.getUTCDate()));
    }
    const diff = Math.ceil((+next - +todayUtc) / DAY_MS);
    if (diff>0 && diff<=days) {
      upcoming.push({ user:u, date: next.toISOString() });
    }
  }
  upcoming.sort((a,b)=> +new Date(a.date) - +new Date(b.date));

  return NextResponse.json({ today: todayList, upcoming });
}

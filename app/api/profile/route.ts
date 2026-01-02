export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { upsertProfile } from "@/lib/db/repo";

function toInt(x: any) {
  const n = parseInt(String(x ?? "0"), 10);
  return Number.isFinite(n) ? n : 0;
}

export async function POST(req: Request) {
  const body = await req.json();

  const saved = await upsertProfile({
    monthly_income: toInt(body.monthly_income),
    fixed_expenses: toInt(body.fixed_expenses),
    savings_goal_monthly: toInt(body.savings_goal_monthly),
    payday_day: Math.min(31, Math.max(1, toInt(body.payday_day))),
  });

  return NextResponse.json(saved);
}

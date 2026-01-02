export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getProfile, listTransactions } from "@/lib/db/repo";
import { computeSafeToSpend } from "@/lib/finance/safeToSpend";

export async function GET() {
  const profile = await getProfile();
  if (!profile) {
    return NextResponse.json(
      { error: "No profile found. Please onboard first." },
      { status: 400 }
    );
  }

  const txns = await listTransactions();
  const result = computeSafeToSpend(profile, txns);

  return NextResponse.json({
    safe_to_spend_today: result.safe_to_spend_today,
    remaining: result.remaining,
    days_left: result.days_left,
    spent_so_far: result.spent_so_far,
    available_month: result.available_month,
    next_payday: result.next_payday,
  });
}

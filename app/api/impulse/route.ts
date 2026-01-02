export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getProfile, listTransactions } from "@/lib/db/repo";
import { computeImpulse } from "@/lib/finance/safeToSpend";

function toInt(x: any) {
  const n = parseInt(String(x ?? "0"), 10);
  return Number.isFinite(n) ? n : 0;
}

export async function POST(req: Request) {
  const profile = await getProfile();
  if (!profile) {
    return NextResponse.json(
      { error: "No profile found. Please onboard first." },
      { status: 400 }
    );
  }

  const body = await req.json();
  const price = Math.max(0, toInt(body.price));
  const note = String(body.note ?? "ของชิ้นนี้");

  const txns = await listTransactions();
  const result = computeImpulse(profile, txns, price, note);

  return NextResponse.json(result);
}

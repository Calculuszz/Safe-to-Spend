export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { addTransaction, getProfile } from "@/lib/db/repo";

function toInt(x: any) {
  const n = parseInt(String(x ?? "0"), 10);
  return Number.isFinite(n) ? n : 0;
}

export async function POST(req: Request) {
  const body = await req.json();

  const profile = await getProfile();
  if (!profile)
    return NextResponse.json({ error: "No profile yet" }, { status: 400 });

  const spent_at = String(
    body.spent_at ?? new Date().toISOString().slice(0, 10)
  );

  const id = await addTransaction({
    amount: Math.max(0, toInt(body.amount)),
    category: String(body.category ?? "other"),
    note: body.note ? String(body.note) : null,
    spent_at,
  });

  return NextResponse.json({ id });
}

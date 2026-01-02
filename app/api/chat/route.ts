// app/api/chat/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getProfile, listTransactions } from "@/lib/db/repo";
import { computeSafeToSpend } from "@/lib/finance/safeToSpend";
import { geminiClient, DEFAULT_MODEL } from "@/lib/ai/gemini";
import { buildSystemInstruction } from "@/lib/ai/prompt";

type IncomingTurn = { role?: string; text?: string };

function toGeminiRole(role: any): "user" | "model" {
  if (role === "assistant" || role === "model") return "model";
  return "user";
}

function textSafe(x: any, max = 2000) {
  const t = String(x ?? "").trim();
  if (!t) return "";
  return t.length > max ? t.slice(0, max) : t;
}

function num(n: any) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v) : 0;
}

function buildContextText(c: any) {
  // CONTEXT แบบมนุษย์ อ่านง่ายกว่า JSON ดิบ
  return [
    "ข้อมูลสถานการณ์ปัจจุบัน (ตัวเลขจากระบบ ใช้อ้างอิงเท่านั้น ห้ามเดาเพิ่ม):",
    `- Safe-to-spend วันนี้: ${num(c.safe_today)} บาท/วัน`,
    `- เงินคงเหลือรอบนี้: ${num(c.remaining)} บาท`,
    `- เหลืออีก: ${num(c.days_left)} วันก่อนเงินเดือนออก`,
    `- ใช้ไปแล้วในรอบนี้: ${num(c.spent_so_far)} บาท`,
    `- งบใช้ได้ทั้งเดือน (หลังหัก fixed+goal): ${num(c.available_month)} บาท`,
    `- รอบเริ่ม: ${c.cycle_start}  |  เงินเดือนออกถัดไป: ${c.next_payday}`,
    `- payday day: วันที่ ${num(c.payday_day)}`,
  ].join("\n");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const message = textSafe(body?.message, 2000);
    if (!message) {
      return NextResponse.json({ error: "Missing message" }, { status: 400 });
    }

    const profile = await getProfile();
    if (!profile) {
      return NextResponse.json(
        { error: "No profile found. Please onboard first." },
        { status: 400 }
      );
    }

    const txns = await listTransactions();
    const st = computeSafeToSpend(profile, txns);

    const context = {
      safe_today: st.safe_to_spend_today,
      remaining: st.remaining,
      days_left: st.days_left,
      spent_so_far: st.spent_so_far,
      available_month: st.available_month,
      cycle_start: st.cycle_start,
      next_payday: st.next_payday,
      payday_day: profile.payday_day,
    };

    // history จาก client: [{role:'user'|'assistant', text:'...'}]
    const rawHistory: IncomingTurn[] = Array.isArray(body?.history)
      ? body.history
      : [];
    const history = rawHistory
      .map((h) => ({
        role: toGeminiRole(h?.role),
        text: textSafe(h?.text, 2000),
      }))
      .filter((h) => {
        // ตัด greeting ทิ้ง
        const t = h.text.toLowerCase();
        if (t.includes("สวัสดี") || t.includes("hello")) return false;
        return h.text.length > 0;
      })
      .slice(-10);

    const ai = geminiClient();

    const res = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents: [
        // context แบบอ่านง่าย
        { role: "user", parts: [{ text: buildContextText(context) }] },

        // short chat memory
        ...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),

        // latest user message
        { role: "user", parts: [{ text: message }] },
      ],
      config: {
        systemInstruction: buildSystemInstruction(),
        maxOutputTokens: 200,
        temperature: 0.45,
      },
    });

    const anyRes: any = res as any;
    const text =
      (typeof anyRes.text === "function" ? anyRes.text() : "") ||
      anyRes?.response?.text?.() ||
      anyRes?.candidates?.[0]?.content?.parts
        ?.map((p: any) => p?.text ?? "")
        .join("") ||
      "";

    return NextResponse.json({
      text: String(text).trim() || "ขอโทษนะ ตอนนี้ตอบไม่ได้ ลองใหม่อีกที",
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Gemini API error", stack: e?.stack },
      { status: 500 }
    );
  }
}

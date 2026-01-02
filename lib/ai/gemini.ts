// lib/ai/gemini.ts
import { GoogleGenAI } from "@google/genai";

export function geminiClient() {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) throw new Error("Missing GOOGLE_API_KEY in environment");
  return new GoogleGenAI({ apiKey: key });
}

// เลือกโมเดล Flash เป็นค่าเริ่มต้น (เร็ว/ถูก เหมาะกับแชต MVP)
// รายชื่อโมเดลดูใน docs ได้ (เปลี่ยนชื่อได้ตามช่วงเวลา) :contentReference[oaicite:2]{index=2}
export const DEFAULT_MODEL = "gemini-3-flash-preview";

"use client";

import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";

type Screen = "onboarding" | "dashboard" | "expense" | "impulse" | "chat";

type SafeToSpendResponse = {
  safe_to_spend_today: number;
  remaining: number;
  days_left: number;
  spent_so_far: number;
  available_month: number;
  next_payday?: string;
};

type ImpulseResponse = {
  baseline: { safe_today: number; remaining: number };
  after_buy: { safe_today: number; remaining: number };
  delta: { safe_today: number; remaining: number };
  summary: string;
};

type ChatTurn = { role: "user" | "assistant"; text: string };

function money(n: number) {
  if (!Number.isFinite(n)) return "-";
  return new Intl.NumberFormat("th-TH").format(Math.round(n));
}

function clampInt(v: string) {
  const n = parseInt(v.replace(/[^0-9-]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}

async function apiGet<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function apiPost<T>(url: string, body: any): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export default function FinancePrototypeUI() {
  const [screen, setScreen] = useState<Screen>("onboarding");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [income, setIncome] = useState("30000");
  const [fixed, setFixed] = useState("12000");
  const [goal, setGoal] = useState("5000");
  const [payday, setPayday] = useState("30");

  const [safe, setSafe] = useState<SafeToSpendResponse | null>(null);

  const [expenseAmount, setExpenseAmount] = useState("150");
  const [expenseCategory, setExpenseCategory] = useState("food");
  const [expenseNote, setExpenseNote] = useState("");

  const [wantName, setWantName] = useState("หูฟัง");
  const [wantPrice, setWantPrice] = useState("1990");
  const [impulseResult, setImpulseResult] = useState<ImpulseResponse | null>(
    null
  );

  const [chatInput, setChatInput] = useState("");
  const [chat, setChat] = useState<ChatTurn[]>([
    {
      role: "assistant",
      text: "สวัสดี! 👋 พิมพ์อะไรก็ได้เลย ฉันจะช่วยดูการเงินของคุณให้นะ",
    },
  ]);

  const nav = useMemo(
    () => [
      { key: "onboarding" as const, label: "🏁 เริ่มต้น", icon: "🏁" },
      { key: "dashboard" as const, label: "📊 Dashboard", icon: "📊" },
      { key: "expense" as const, label: "➕ รายจ่าย", icon: "➕" },
      { key: "impulse" as const, label: "🤔 Impulse", icon: "🤔" },
      { key: "chat" as const, label: "💬 Chat", icon: "💬" },
    ],
    []
  );

  async function refreshSafe() {
    setError(null);
    setLoading(true);
    try {
      const data = await apiGet<SafeToSpendResponse>("/api/safe-to-spend");
      setSafe(data);
    } catch (e: any) {
      setError(e?.message || "โหลดข้อมูลไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  async function saveOnboarding() {
    setError(null);
    setLoading(true);
    try {
      await apiPost("/api/profile", {
        monthly_income: clampInt(income),
        fixed_expenses: clampInt(fixed),
        savings_goal_monthly: clampInt(goal),
        payday_day: clampInt(payday),
      });
      await refreshSafe();
      setScreen("dashboard");
    } catch (e: any) {
      setError(e?.message || "บันทึกโปรไฟล์ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  async function addExpense() {
    setError(null);
    setLoading(true);
    try {
      await apiPost("/api/transactions", {
        amount: clampInt(expenseAmount),
        category: expenseCategory,
        note: expenseNote,
        spent_at: new Date().toISOString().slice(0, 10),
      });
      setExpenseNote("");
      await refreshSafe();
      setScreen("dashboard");
    } catch (e: any) {
      setError(e?.message || "เพิ่มรายจ่ายไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  async function runImpulse() {
    setError(null);
    setLoading(true);
    try {
      const data = await apiPost<ImpulseResponse>("/api/impulse", {
        price: clampInt(wantPrice),
        note: wantName,
      });
      setImpulseResult(data);
    } catch (e: any) {
      setError(e?.message || "คำนวณ what-if ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  async function sendChat() {
    const msg = chatInput.trim();
    if (!msg) return;

    setChatInput("");
    setError(null);

    // 1) สร้าง nextChat แบบชัวร์ (กัน state async)
    const nextChat: ChatTurn[] = [...chat, { role: "user", text: msg }];
    setChat(nextChat);

    try {
      // 2) ส่ง history ไปด้วย (เอาทั้งหมดหรือเอาแค่ท้าย ๆ)
      const data = await apiPost<{ text: string }>("/api/chat", {
        message: msg,
        history: nextChat.slice(-12), // ส่งแค่ 12 turn ล่าสุดพอ
      });

      setChat((prev) => [...prev, { role: "assistant", text: data.text }]);
    } catch (e: any) {
      setChat((prev) => [
        ...prev,
        { role: "assistant", text: "ขอโทษนะ ตอนนี้ตอบไม่ได้ลองใหม่อีกทีนะ 😅" },
      ]);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50 via-purple-50 to-fuchsia-50">
      {/* Animated Background Orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse"></div>
        <div
          className="absolute bottom-0 right-1/4 w-96 h-96 bg-fuchsia-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse"
          style={{ animationDelay: "2s" }}
        ></div>
        <div
          className="absolute top-1/2 left-1/2 w-96 h-96 bg-violet-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse"
          style={{ animationDelay: "4s" }}
        ></div>
      </div>

      <div className="relative mx-auto w-full max-w-7xl px-4 py-8">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center gap-2 mb-4">
            <div className="text-5xl">💰</div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 bg-clip-text text-transparent">
              Safe to Spend
            </h1>
          </div>
          <p className="text-muted-foreground text-lg">
            จัดการการเงินอย่างชาญฉลาด ใช้จ่ายอย่างมั่นใจ
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-6 flex justify-center">
          <div className="inline-flex gap-2 p-2 bg-white/70 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20">
            {nav.map((n) => (
              <button
                key={n.key}
                onClick={() => setScreen(n.key)}
                className={`
                  px-6 py-3 rounded-xl font-medium transition-all duration-300 whitespace-nowrap
                  ${
                    screen === n.key
                      ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg scale-105"
                      : "text-gray-600 hover:bg-white/50 hover:scale-105"
                  }
                `}
              >
                {n.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 mx-auto max-w-4xl animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="rounded-2xl border-2 border-red-200 bg-red-50 px-6 py-4 text-red-800 shadow-lg">
              <div className="flex items-center gap-2">
                <span className="text-2xl">⚠️</span>
                <span className="font-medium">{error}</span>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Main Content */}
          <div className="lg:col-span-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {screen === "onboarding" && (
              <div className="bg-white/70 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-8">
                <div className="mb-6">
                  <h2 className="text-3xl font-bold bg-gradient-to-r from-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
                    เริ่มต้นใช้งาน
                  </h2>
                  <p className="text-muted-foreground mt-2">
                    กรอกข้อมูลพื้นฐานเพื่อเริ่มจัดการการเงิน
                  </p>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-3">
                    <Label className="text-base font-semibold">
                      💵 รายได้ต่อเดือน
                    </Label>
                    <Input
                      value={income}
                      onChange={(e) => setIncome(e.target.value)}
                      inputMode="numeric"
                      className="h-12 text-lg border-2 focus:border-violet-500 transition-colors"
                      placeholder="30,000"
                    />
                  </div>

                  <div className="space-y-3">
                    <Label className="text-base font-semibold">
                      🏠 ค่าใช้จ่ายคงที่
                    </Label>
                    <Input
                      value={fixed}
                      onChange={(e) => setFixed(e.target.value)}
                      inputMode="numeric"
                      className="h-12 text-lg border-2 focus:border-violet-500 transition-colors"
                      placeholder="12,000"
                    />
                  </div>

                  <div className="space-y-3">
                    <Label className="text-base font-semibold">
                      🎯 เป้าหมายออมเงิน
                    </Label>
                    <Input
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      inputMode="numeric"
                      className="h-12 text-lg border-2 focus:border-violet-500 transition-colors"
                      placeholder="5,000"
                    />
                  </div>

                  <div className="space-y-3">
                    <Label className="text-base font-semibold">
                      📅 วันเงินเดือนออก
                    </Label>
                    <Input
                      value={payday}
                      onChange={(e) => setPayday(e.target.value)}
                      inputMode="numeric"
                      className="h-12 text-lg border-2 focus:border-violet-500 transition-colors"
                      placeholder="30"
                    />
                  </div>
                </div>

                <div className="mt-8 p-6 bg-gradient-to-r from-violet-50 to-fuchsia-50 rounded-2xl border border-violet-200">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">💡</span>
                    <div>
                      <p className="font-semibold text-violet-900">เคล็ดลับ</p>
                      <p className="text-sm text-violet-700 mt-1">
                        เริ่มต้นด้วยตัวเลขประมาณการก่อน
                        แล้วค่อยปรับให้ตรงกับชีวิตจริงในภายหลัง
                      </p>
                    </div>
                  </div>
                </div>

                <Button
                  onClick={saveOnboarding}
                  disabled={loading}
                  className="mt-8 w-full h-14 text-lg font-semibold bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"
                >
                  {loading ? "กำลังบันทึก..." : "เริ่มใช้งาน 🚀"}
                </Button>
              </div>
            )}

            {screen === "dashboard" && (
              <div className="space-y-6">
                {/* Main Safe to Spend Card */}
                <div className="bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 rounded-3xl shadow-2xl p-8 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-medium opacity-90">
                      จำนวนที่ใช้ได้วันนี้
                    </h3>
                    <button
                      onClick={refreshSafe}
                      disabled={loading}
                      className="px-4 py-2 bg-white/20 hover:bg-white/30 backdrop-blur rounded-xl transition-all duration-300 hover:scale-105 disabled:opacity-50"
                    >
                      {loading ? "⏳" : "🔄"}
                    </button>
                  </div>

                  <div className="mb-6">
                    <div className="text-7xl font-bold tracking-tight">
                      ฿{money(safe?.safe_to_spend_today ?? 0)}
                    </div>
                    <div className="text-white/70 mt-2 text-lg">
                      Safe to Spend Today
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-4">
                      <div className="text-white/70 text-sm mb-1">
                        เหลือทั้งหมด
                      </div>
                      <div className="text-2xl font-bold">
                        ฿{money(safe?.remaining ?? 0)}
                      </div>
                    </div>
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-4">
                      <div className="text-white/70 text-sm mb-1">เหลืออีก</div>
                      <div className="text-2xl font-bold">
                        {safe?.days_left ?? "-"} วัน
                      </div>
                    </div>
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-4">
                      <div className="text-white/70 text-sm mb-1">
                        ใช้ไปแล้ว
                      </div>
                      <div className="text-2xl font-bold">
                        ฿{money(safe?.spent_so_far ?? 0)}
                      </div>
                    </div>
                  </div>

                  {safe?.next_payday && (
                    <div className="mt-4 text-center text-white/60 text-sm">
                      วันเงินเดือนถัดไป: {safe.next_payday}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="grid md:grid-cols-3 gap-4">
                  <button
                    onClick={() => setScreen("expense")}
                    className="group bg-white/70 backdrop-blur-xl rounded-2xl p-6 shadow-lg border border-white/20 hover:shadow-2xl transition-all duration-300 hover:scale-105 text-left"
                  >
                    <div className="text-4xl mb-3 group-hover:scale-110 transition-transform duration-300">
                      ➕
                    </div>
                    <div className="font-semibold text-lg text-gray-900">
                      เพิ่มรายจ่าย
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      บันทึกค่าใช้จ่าย
                    </div>
                  </button>

                  <button
                    onClick={() => setScreen("impulse")}
                    className="group bg-white/70 backdrop-blur-xl rounded-2xl p-6 shadow-lg border border-white/20 hover:shadow-2xl transition-all duration-300 hover:scale-105 text-left"
                  >
                    <div className="text-4xl mb-3 group-hover:scale-110 transition-transform duration-300">
                      🤔
                    </div>
                    <div className="font-semibold text-lg text-gray-900">
                      Impulse Check
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      ซื้อหรือไม่ซื้อดี?
                    </div>
                  </button>

                  <button
                    onClick={() => setScreen("chat")}
                    className="group bg-white/70 backdrop-blur-xl rounded-2xl p-6 shadow-lg border border-white/20 hover:shadow-2xl transition-all duration-300 hover:scale-105 text-left"
                  >
                    <div className="text-4xl mb-3 group-hover:scale-110 transition-transform duration-300">
                      💬
                    </div>
                    <div className="font-semibold text-lg text-gray-900">
                      ถาม AI
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      คุยกับผู้ช่วย AI
                    </div>
                  </button>
                </div>
              </div>
            )}

            {screen === "expense" && (
              <div className="bg-white/70 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-8">
                <div className="mb-6">
                  <h2 className="text-3xl font-bold bg-gradient-to-r from-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
                    เพิ่มรายจ่าย
                  </h2>
                  <p className="text-muted-foreground mt-2">
                    บันทึกค่าใช้จ่ายของคุณ
                  </p>
                </div>

                <div className="grid gap-6 md:grid-cols-2 mb-6">
                  <div className="space-y-3">
                    <Label className="text-base font-semibold">
                      💰 จำนวนเงิน (บาท)
                    </Label>
                    <Input
                      value={expenseAmount}
                      onChange={(e) => setExpenseAmount(e.target.value)}
                      inputMode="numeric"
                      className="h-12 text-lg border-2 focus:border-violet-500 transition-colors"
                      placeholder="150"
                    />
                  </div>

                  <div className="space-y-3">
                    <Label className="text-base font-semibold">
                      📂 หมวดหมู่
                    </Label>
                    <Select
                      value={expenseCategory}
                      onValueChange={setExpenseCategory}
                    >
                      <SelectTrigger className="h-12 text-lg border-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="food">🍜 อาหาร</SelectItem>
                        <SelectItem value="transport">🚗 เดินทาง</SelectItem>
                        <SelectItem value="coffee">☕ กาแฟ</SelectItem>
                        <SelectItem value="shopping">🛍️ ช้อปปิ้ง</SelectItem>
                        <SelectItem value="other">📝 อื่นๆ</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-3 mb-6">
                  <Label className="text-base font-semibold">
                    📝 โน้ต (ถ้ามี)
                  </Label>
                  <Textarea
                    value={expenseNote}
                    onChange={(e) => setExpenseNote(e.target.value)}
                    placeholder="เช่น ข้าวกลางวันกับเพื่อน"
                    className="min-h-24 text-base border-2 focus:border-violet-500 transition-colors"
                  />
                </div>

                <div className="flex gap-3">
                  <Button
                    onClick={addExpense}
                    disabled={loading}
                    className="flex-1 h-14 text-lg font-semibold bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"
                  >
                    {loading ? "กำลังบันทึก..." : "บันทึกรายจ่าย ✓"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setScreen("dashboard")}
                    className="h-14 px-8 border-2 hover:bg-white/50 transition-all duration-300"
                  >
                    ยกเลิก
                  </Button>
                </div>
              </div>
            )}

            {screen === "impulse" && (
              <div className="bg-white/70 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-8">
                <div className="mb-6">
                  <h2 className="text-3xl font-bold bg-gradient-to-r from-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
                    Impulse Check
                  </h2>
                  <p className="text-muted-foreground mt-2">
                    ดูผลกระทบก่อนตัดสินใจซื้อ
                  </p>
                </div>

                <div className="grid gap-6 md:grid-cols-2 mb-6">
                  <div className="space-y-3">
                    <Label className="text-base font-semibold">
                      🛍️ ของที่อยากซื้อ
                    </Label>
                    <Input
                      value={wantName}
                      onChange={(e) => setWantName(e.target.value)}
                      className="h-12 text-lg border-2 focus:border-violet-500 transition-colors"
                      placeholder="เช่น หูฟัง AirPods"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label className="text-base font-semibold">
                      💵 ราคา (บาท)
                    </Label>
                    <Input
                      value={wantPrice}
                      onChange={(e) => setWantPrice(e.target.value)}
                      inputMode="numeric"
                      className="h-12 text-lg border-2 focus:border-violet-500 transition-colors"
                      placeholder="1,990"
                    />
                  </div>
                </div>

                <Button
                  onClick={runImpulse}
                  disabled={loading}
                  className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 mb-6"
                >
                  {loading ? "กำลังคำนวณ..." : "คำนวณผลกระทบ 🔍"}
                </Button>

                {impulseResult && (
                  <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-6 border-2 border-green-200">
                        <div className="flex items-center gap-2 mb-4">
                          <span className="text-3xl">✅</span>
                          <h3 className="text-xl font-bold text-green-900">
                            ถ้าไม่ซื้อ
                          </h3>
                        </div>
                        <div className="space-y-3">
                          <div>
                            <div className="text-sm text-green-700">
                              Safe-to-Spend วันนี้
                            </div>
                            <div className="text-3xl font-bold text-green-900">
                              ฿{money(impulseResult.baseline.safe_today)}
                            </div>
                          </div>
                          <div>
                            <div className="text-sm text-green-700">
                              เหลือทั้งหมด
                            </div>
                            <div className="text-xl font-semibold text-green-800">
                              ฿{money(impulseResult.baseline.remaining)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gradient-to-br from-orange-50 to-red-50 rounded-2xl p-6 border-2 border-orange-200">
                        <div className="flex items-center gap-2 mb-4">
                          <span className="text-3xl">🛒</span>
                          <h3 className="text-xl font-bold text-orange-900">
                            ถ้าซื้อเลย
                          </h3>
                        </div>
                        <div className="space-y-3">
                          <div>
                            <div className="text-sm text-orange-700">
                              Safe-to-Spend วันนี้
                            </div>
                            <div className="text-3xl font-bold text-orange-900">
                              ฿{money(impulseResult.after_buy.safe_today)}
                            </div>
                          </div>
                          <div>
                            <div className="text-sm text-orange-700">
                              เหลือทั้งหมด
                            </div>
                            <div className="text-xl font-semibold text-orange-800">
                              ฿{money(impulseResult.after_buy.remaining)}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-gradient-to-r from-violet-50 to-fuchsia-50 rounded-2xl p-6 border-2 border-violet-200">
                      <div className="flex items-start gap-3 mb-3">
                        <span className="text-3xl">📊</span>
                        <div className="flex-1">
                          <h4 className="font-bold text-lg text-violet-900 mb-2">
                            สรุปผลกระทบ
                          </h4>
                          <p className="text-violet-800">
                            {impulseResult.summary}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-4">
                        <Badge
                          variant="outline"
                          className="text-base px-4 py-2 bg-white/50"
                        >
                          Δ วันนี้ {money(impulseResult.delta.safe_today)} บาท
                        </Badge>
                        <Badge
                          variant="outline"
                          className="text-base px-4 py-2 bg-white/50"
                        >
                          Δ ทั้งหมด {money(impulseResult.delta.remaining)} บาท
                        </Badge>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {screen === "chat" && (
              <div className="bg-white/70 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-8">
                <div className="mb-6">
                  <h2 className="text-3xl font-bold bg-gradient-to-r from-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
                    แชทกับ AI
                  </h2>
                  <p className="text-muted-foreground mt-2">
                    ถามคำถามเกี่ยวกับการเงินของคุณ
                  </p>
                </div>

                <div className="h-[500px] overflow-auto rounded-2xl bg-gradient-to-br from-violet-50/50 to-fuchsia-50/50 p-6 mb-4 border-2 border-violet-100">
                  <div className="space-y-4">
                    {chat.map((t, i) => (
                      <div
                        key={i}
                        className={`
                          animate-in fade-in slide-in-from-bottom-2 duration-300
                          ${
                            t.role === "user"
                              ? "flex justify-end"
                              : "flex justify-start"
                          }
                        `}
                      >
                        <div
                          className={`
                            max-w-[85%] rounded-2xl px-5 py-3 shadow-md
                            ${
                              t.role === "user"
                                ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
                                : "bg-white/90 backdrop-blur text-gray-800 border border-violet-100"
                            }
                          `}
                        >
                          {t.text}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3">
                  <Input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="เช่น เดือนนี้ช็อตไหม? หรือ ถ้าซื้อกาแฟทุกวันจะเป็นไง?"
                    className="h-14 text-base border-2 focus:border-violet-500 transition-colors"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") sendChat();
                    }}
                  />
                  <Button
                    onClick={sendChat}
                    className="h-14 px-8 text-lg font-semibold bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"
                  >
                    ส่ง 💬
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-4 animate-in fade-in slide-in-from-right-4 duration-700">
            <div className="bg-white/70 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-6 sticky top-6">
              <h3 className="text-xl font-bold mb-6 bg-gradient-to-r from-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
                ภาพรวมด่วน
              </h3>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gradient-to-r from-violet-50 to-purple-50 rounded-xl">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">💰</span>
                    <span className="text-sm font-medium text-gray-700">
                      Safe Today
                    </span>
                  </div>
                  <span className="text-lg font-bold text-violet-900">
                    ฿{money(safe?.safe_to_spend_today ?? 0)}
                  </span>
                </div>

                <div className="flex items-center justify-between p-4 bg-gradient-to-r from-fuchsia-50 to-pink-50 rounded-xl">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">💎</span>
                    <span className="text-sm font-medium text-gray-700">
                      เหลือทั้งหมด
                    </span>
                  </div>
                  <span className="text-lg font-bold text-fuchsia-900">
                    ฿{money(safe?.remaining ?? 0)}
                  </span>
                </div>

                <div className="flex items-center justify-between p-4 bg-gradient-to-r from-purple-50 to-violet-50 rounded-xl">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">📅</span>
                    <span className="text-sm font-medium text-gray-700">
                      เหลืออีก
                    </span>
                  </div>
                  <span className="text-lg font-bold text-purple-900">
                    {safe?.days_left ?? "-"} วัน
                  </span>
                </div>
              </div>

              <Separator className="my-6" />

              <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl p-5 border border-amber-200">
                <div className="flex items-start gap-3">
                  <span className="text-3xl">✨</span>
                  <div>
                    <h4 className="font-bold text-amber-900 mb-2">
                      วิธีใช้งาน
                    </h4>
                    <ol className="text-sm text-amber-800 space-y-2 list-decimal list-inside">
                      <li>ดูยอด Safe-to-Spend วันนี้</li>
                      <li>เพิ่มรายจ่ายแล้วดูตัวเลขเปลี่ยน</li>
                      <li>ลอง Impulse Check ก่อนซื้อ</li>
                      <li>ถาม AI เมื่อมีข้อสงสัย</li>
                    </ol>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// lib/finance/safeToSpend.ts
import { getCycle, isWithinCycle } from "./cycle";

export type Profile = {
  monthly_income: number;
  fixed_expenses: number;
  savings_goal_monthly: number;
  payday_day: number; // 1-31
};

export type Transaction = {
  amount: number; // รายจ่ายเป็นบวก
  spent_at: string | Date; // 'YYYY-MM-DD' หรือ Date
};

export type SafeToSpendResult = {
  available_month: number;
  spent_so_far: number;
  remaining: number;
  days_left: number;
  safe_to_spend_today: number;
  cycle_start: string; // ISO date
  next_payday: string; // ISO date
};

function toDate(x: string | Date) {
  if (x instanceof Date) return x;
  // 'YYYY-MM-DD' -> local date
  const [y, m, d] = x.split("-").map((v) => parseInt(v, 10));
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function floorInt(n: number) {
  return Math.floor(n);
}

export function computeSafeToSpend(
  profile: Profile,
  txns: Transaction[],
  now: Date = new Date()
): SafeToSpendResult {
  const { cycleStart, nextPayday, daysLeft } = getCycle(
    now,
    profile.payday_day
  );

  const available_month =
    (profile.monthly_income || 0) -
    (profile.fixed_expenses || 0) -
    (profile.savings_goal_monthly || 0);

  // รวมเฉพาะ transaction ในรอบปัจจุบัน
  const spent_so_far = txns.reduce((sum, t) => {
    const d = toDate(t.spent_at);
    if (!isWithinCycle(d, cycleStart, nextPayday)) return sum;
    const amt = Number(t.amount) || 0;
    return sum + Math.max(0, amt); // กันติดลบ / รายรับ (MVP)
  }, 0);

  const remaining = available_month - spent_so_far;

  const safe_to_spend_today = Math.max(0, floorInt(remaining / daysLeft));

  const iso = (d: Date) => d.toISOString().slice(0, 10);

  return {
    available_month,
    spent_so_far,
    remaining,
    days_left: daysLeft,
    safe_to_spend_today,
    cycle_start: iso(cycleStart),
    next_payday: iso(nextPayday),
  };
}

export type ImpulseResult = {
  baseline: { safe_today: number; remaining: number };
  after_buy: { safe_today: number; remaining: number };
  delta: { safe_today: number; remaining: number };
  summary: string;
};

export function computeImpulse(
  profile: Profile,
  txns: Transaction[],
  price: number,
  note: string,
  now: Date = new Date()
): ImpulseResult {
  const base = computeSafeToSpend(profile, txns, now);

  const priceClamped = Math.max(0, Number(price) || 0);
  const remainingAfter = base.remaining - priceClamped;
  const safeAfter = Math.max(0, Math.floor(remainingAfter / base.days_left));

  const deltaSafe = safeAfter - base.safe_to_spend_today;
  const deltaRemain = remainingAfter - base.remaining; // negative

  const summary =
    `ถ้าซื้อ “${note || "รายการนี้"}” ราคา ${Math.round(priceClamped)} บาท ` +
    `Safe-to-Spend ต่อวันจะ ${
      deltaSafe === 0 ? "ไม่เปลี่ยน" : deltaSafe > 0 ? "เพิ่มขึ้น" : "ลดลง"
    } ` +
    `${deltaSafe === 0 ? "" : `${Math.abs(deltaSafe)} บาท/วัน`} ` +
    `และเงินคงเหลือจะ ${deltaRemain < 0 ? "ลดลง" : "เพิ่มขึ้น"} ${Math.abs(
      Math.round(deltaRemain)
    )} บาท`;

  return {
    baseline: {
      safe_today: base.safe_to_spend_today,
      remaining: base.remaining,
    },
    after_buy: { safe_today: safeAfter, remaining: remainingAfter },
    delta: { safe_today: deltaSafe, remaining: deltaRemain },
    summary,
  };
}

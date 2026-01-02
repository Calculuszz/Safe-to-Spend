// lib/finance/cycle.ts
// คิด "รอบเงินเดือน" จาก payday_day (1-31)
// rule (MVP): รอบปัจจุบันเริ่มที่ payday ล่าสุด (00:00) จนถึงวันก่อน payday ถัดไป (23:59)
// nextPayday = วัน payday ถัดไป (ถ้าวันนั้นไม่มีในเดือน เช่น 31) -> clamp เป็นวันสุดท้ายของเดือน

export type PayCycle = {
  cycleStart: Date; // inclusive
  nextPayday: Date; // exclusive boundary (day of payday at 00:00)
  daysLeft: number; // จำนวนวันคงเหลือ (>=1)
};

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysInMonth(year: number, monthIndex0: number) {
  // monthIndex0: 0-11
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

function clampDayToMonth(year: number, monthIndex0: number, day: number) {
  const dim = daysInMonth(year, monthIndex0);
  return Math.max(1, Math.min(day, dim));
}

export function getCycle(nowInput: Date, paydayDay: number): PayCycle {
  const now = startOfDay(nowInput);
  const y = now.getFullYear();
  const m = now.getMonth();

  const paydayThisMonth = new Date(y, m, clampDayToMonth(y, m, paydayDay));
  const paydayThisMonthStart = startOfDay(paydayThisMonth);

  // ถ้าวันนี้ "ก่อน" payday ของเดือนนี้ -> รอบเริ่ม payday เดือนที่แล้ว
  let cycleStart: Date;
  let nextPayday: Date;

  if (now < paydayThisMonthStart) {
    // cycleStart = payday เดือนที่แล้ว
    const prevMonth = m - 1;
    const prevDate = new Date(y, prevMonth, 1); // auto handle year wrap
    const py = prevDate.getFullYear();
    const pm = prevDate.getMonth();
    cycleStart = new Date(py, pm, clampDayToMonth(py, pm, paydayDay));
    cycleStart = startOfDay(cycleStart);

    nextPayday = paydayThisMonthStart; // payday ของเดือนนี้
  } else {
    // cycleStart = payday เดือนนี้
    cycleStart = paydayThisMonthStart;

    // nextPayday = payday เดือนหน้า
    const nextMonth = m + 1;
    const nextDate = new Date(y, nextMonth, 1);
    const ny = nextDate.getFullYear();
    const nm = nextDate.getMonth();
    nextPayday = new Date(ny, nm, clampDayToMonth(ny, nm, paydayDay));
    nextPayday = startOfDay(nextPayday);
  }

  // daysLeft: จำนวนวันจาก "พรุ่งนี้? หรือวันนี้?" -> เลือกแบบเดียวให้คงที่
  // ที่นี่เลือกแบบ: รวมวันนี้ด้วย (inclusive) => ถ้าวันนี้คือวันสุดท้ายก่อน payday ก็ daysLeft = 1
  const msPerDay = 24 * 60 * 60 * 1000;
  const diffDays = Math.ceil((nextPayday.getTime() - now.getTime()) / msPerDay);
  const daysLeft = Math.max(1, diffDays);

  return { cycleStart, nextPayday, daysLeft };
}

export function isWithinCycle(
  spentAt: Date,
  cycleStart: Date,
  nextPayday: Date
) {
  const d = startOfDay(spentAt).getTime();
  return (
    d >= startOfDay(cycleStart).getTime() &&
    d < startOfDay(nextPayday).getTime()
  );
}

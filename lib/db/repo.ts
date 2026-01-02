// lib/db/repo.ts (Supabase version)
import { supabaseServer } from "@/lib/supabase/server";

export type ProfileRow = {
  user_id: string;
  monthly_income: number;
  fixed_expenses: number;
  savings_goal_monthly: number;
  payday_day: number;
};

export type TxRow = {
  id: string;
  user_id: string;
  amount: number;
  category: string;
  note: string | null;
  spent_at: string; // YYYY-MM-DD
};

export const LOCAL_USER_ID = "local";

export async function getProfile(
  userId = LOCAL_USER_ID
): Promise<ProfileRow | null> {
  const sb = supabaseServer();
  const { data, error } = await sb
    .from("profiles")
    .select(
      "user_id, monthly_income, fixed_expenses, savings_goal_monthly, payday_day"
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ?? null;
}

export async function upsertProfile(
  p: Omit<ProfileRow, "user_id">,
  userId = LOCAL_USER_ID
): Promise<ProfileRow | null> {
  const sb = supabaseServer();

  const payload = {
    user_id: userId,
    monthly_income: p.monthly_income,
    fixed_expenses: p.fixed_expenses,
    savings_goal_monthly: p.savings_goal_monthly,
    payday_day: p.payday_day,
  };

  const { error } = await sb
    .from("profiles")
    .upsert(payload, { onConflict: "user_id" });
  if (error) throw new Error(error.message);

  return getProfile(userId);
}

export async function addTransaction(
  t: Omit<TxRow, "id" | "user_id">,
  userId = LOCAL_USER_ID
): Promise<string> {
  const sb = supabaseServer();

  const { data, error } = await sb
    .from("transactions")
    .insert({
      user_id: userId,
      amount: t.amount,
      category: t.category,
      note: t.note ?? null,
      spent_at: t.spent_at, // 'YYYY-MM-DD'
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return data.id as string;
}

export async function listTransactions(
  userId = LOCAL_USER_ID
): Promise<TxRow[]> {
  const sb = supabaseServer();

  const { data, error } = await sb
    .from("transactions")
    .select("id, user_id, amount, category, note, spent_at")
    .eq("user_id", userId)
    .order("spent_at", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as TxRow[];
}

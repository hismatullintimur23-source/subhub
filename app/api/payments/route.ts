import { NextResponse, type NextRequest } from "next/server";
import { adminClient, siteUrl, userClient } from "@/lib/server";
import { paymentsMode, yookassa } from "@/lib/payments";

export const dynamic = "force-dynamic";
export const GET = () => NextResponse.json({ mode: paymentsMode() });

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const mode = paymentsMode();
  if (mode === "off") return fail("Платежи не настроены", 503);
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail("Запрещено", 403);
  const { data } = await (await userClient()).auth.getUser();
  if (!data.user) return fail("Войдите в аккаунт", 401);
  const { amount } = await req.json().catch(() => ({}));
  if (!Number.isInteger(amount) || amount < 10_000 || amount > 10_000_000) return fail("Сумма от 100 до 100 000 ₽", 400);

  const admin = adminClient();
  const { data: profile } = await admin.from("profiles").select("is_blocked").eq("id", data.user.id).single();
  if (!profile || profile.is_blocked) return fail("Аккаунт заблокирован", 403);
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("payments").select("id", { count: "exact", head: true }).eq("user_id", data.user.id).gt("created_at", since);
  if ((count ?? 0) >= 10) return fail("Слишком много пополнений, попробуйте позже", 429);

  const { data: pay, error } = await admin.from("payments").insert({ user_id: data.user.id, amount, provider: mode }).select("id").single();
  if (error) return fail("Не удалось создать платёж", 500);

  if (mode === "test") {
    const r = await admin.rpc("confirm_payment", { p_payment: pay.id, p_provider_id: "test-" + pay.id, p_amount: amount });
    return r.error ? fail("Не удалось пополнить", 500) : NextResponse.json({ ok: true });
  }
  try {
    const p = await yookassa("/payments", {
      method: "POST",
      headers: { "Idempotence-Key": pay.id },
      body: JSON.stringify({
        amount: { value: (amount / 100).toFixed(2), currency: "RUB" }, capture: true,
        confirmation: { type: "redirect", return_url: siteUrl() + "/wallet?paid=1" },
        description: "Пополнение баланса SubHub", metadata: { payment_id: pay.id },
      }),
    });
    return NextResponse.json({ url: p.confirmation.confirmation_url });
  } catch (e) { return fail((e as Error).message, 502); }
}

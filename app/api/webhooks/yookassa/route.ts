import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/server";
import { yookassa } from "@/lib/payments";

export async function POST(req: NextRequest) {
  const id = (await req.json().catch(() => null))?.object?.id;
  if (typeof id !== "string" || !/^[\w-]{10,64}$/.test(id)) return NextResponse.json({}, { status: 400 });
  // телу уведомления не доверяем: статус и сумму берём напрямую из API провайдера
  const p = await yookassa("/payments/" + id);
  if (p.status === "succeeded" && p.amount.currency === "RUB" && p.metadata?.payment_id) {
    const { error } = await adminClient().rpc("confirm_payment", { p_payment: p.metadata.payment_id, p_provider_id: p.id, p_amount: Math.round(Number(p.amount.value) * 100) });
    if (error) return NextResponse.json({}, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

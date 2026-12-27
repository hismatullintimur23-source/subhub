"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { db } from "@/lib/supabase";
import { date, rub, statusName, txName } from "@/lib/format";
import { useApp } from "@/components/app";
import { Empty, Loading, Title } from "@/components/ui";

const tabs = { stats: "Статистика", profiles: "Пользователи", products: "Объявления", orders: "Заказы", complaints: "Жалобы", transactions: "Транзакции", withdrawals: "Выводы" };
type Tab = keyof typeof tabs;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

export default function Admin() {
  const { me, ready, toast } = useApp();
  const [tab, setTab] = useState<Tab>("stats");
  const [rows, setRows] = useState<Row[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [page, setPage] = useState(0);

  const load = useCallback(async () => {
    if (tab === "stats") return void setStats(((await db.rpc("admin_stats")).data as Record<string, number>) ?? {});
    const { data, error } = await db.from(tab).select("*").order("created_at", { ascending: false }).range(page * 50, page * 50 + 49);
    if (error) toast(error.message);
    setRows(data ?? []);
  }, [tab, page]);
  useEffect(() => { setRows([]); if (me?.is_admin) load(); }, [me?.is_admin, load]);

  if (!ready) return <Loading />;
  // интерфейс скрывается здесь, а данные защищены правилами RLS и проверками в функциях
  if (!me?.is_admin) return <Empty text="Нет доступа" href="/" cta="На главную" />;

  const rpc = async (fn: string, args: object) => { const { error } = await db.rpc(fn, args); if (error) toast(error.message); load(); };
  const btn = (text: string, onClick: () => void) => <button key={text} className="btn-ghost py-1" onClick={() => confirm(text + "?") && onClick()}>{text}</button>;

  function view(r: Row): [string, string, React.ReactNode?] {
    switch (tab) {
      case "profiles": return [`${r.name} (@${r.username})`, `с ${date(r.created_at)}${r.is_admin ? " · админ" : ""}${r.is_blocked ? " · заблокирован" : ""}`,
        !r.is_admin && btn(r.is_blocked ? "Разблокировать" : "Заблокировать", () => rpc("admin_block_user", { p_id: r.id, p_blocked: !r.is_blocked }))];
      case "products": return [r.title, `${r.service} · ${rub(r.price)} · ${r.status}`, <><Link className="btn-ghost py-1" href={`/product/${r.id}`}>Открыть</Link>
        {r.status !== "deleted" && btn(r.status === "blocked" ? "Снять блокировку" : "Заблокировать", () => rpc("admin_product", { p_id: r.id, p_blocked: r.status !== "blocked" }))}</>];
      case "orders": return [r.title, `${rub(r.price)} · комиссия ${rub(r.fee)} · ${statusName[r.status]}`, r.status === "disputed" && <>
        {btn("Вернуть покупателю", () => rpc("order_action", { p_order: r.id, p_action: "admin_refund" }))}{btn("Отдать продавцу", () => rpc("order_action", { p_order: r.id, p_action: "admin_release" }))}</>];
      case "complaints": return [r.body, `${date(r.created_at)} · ${r.status === "open" ? "открыта" : "решена"}`, <>
        <Link className="btn-ghost py-1" href={r.order_id ? "/chats" : `/product/${r.product_id}`}>{r.order_id ? "Переписка" : "Объявление"}</Link>
        {r.status === "open" && !r.order_id && btn("Закрыть жалобу", () => rpc("admin_resolve_complaint", { p_id: r.id }))}</>];
      case "transactions": return [`${txName[r.kind]} · ${rub(r.amount)}`, `${date(r.created_at)} · пользователь ${r.user_id.slice(0, 8)}`];
      default: return [`${rub(r.amount)} → ${r.destination}`, `${date(r.created_at)} · ${r.status}`, r.status === "pending" && <>
        {btn("Выплачено", () => rpc("admin_withdrawal", { p_id: r.id, p_paid: true }))}{btn("Отклонить", () => rpc("admin_withdrawal", { p_id: r.id, p_paid: false }))}</>];
    }
  }
  const names: Record<string, string> = { users: "Пользователи", products: "Активные объявления", orders: "Заказы", escrow: "В резерве", turnover: "Оборот", fees: "Доход платформы", complaints: "Открытые жалобы" };

  return (
    <div>
      <Title right={<Link href="/chats" className="btn-ghost">Чаты поддержки</Link>}>Админ-панель</Title>
      <div className="mb-4 flex gap-2 overflow-x-auto">{(Object.keys(tabs) as Tab[]).map((t) => <button key={t} className={`chip ${tab === t ? "chip-on" : ""}`} onClick={() => { setTab(t); setPage(0); }}>{tabs[t]}</button>)}</div>
      {tab === "stats" ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Object.entries(stats).map(([k, v]) => <div key={k} className="card p-4"><p className="text-xs text-muted">{names[k]}</p><b className="text-xl">{["escrow", "turnover", "fees"].includes(k) ? rub(v) : v}</b></div>)}</div>
      ) : (<>
        {!rows.length && <Empty text="Записей нет" />}
        <div className="space-y-2">{rows.map((r) => {
          const [a, b, actions] = view(r);
          return <div key={r.id} className="card flex flex-wrap items-center gap-2 p-3"><div className="mr-auto min-w-0 text-sm"><b className="block break-words">{a}</b><span className="text-xs text-muted">{b}</span></div>{actions}</div>;
        })}</div>
        <div className="mt-4 flex justify-center gap-3"><button className="btn-ghost" disabled={!page} onClick={() => setPage(page - 1)}>Назад</button><button className="btn-ghost" disabled={rows.length < 50} onClick={() => setPage(page + 1)}>Вперёд</button></div>
      </>)}
    </div>
  );
}

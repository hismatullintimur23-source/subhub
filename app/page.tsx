"use client";
import Link from "next/link";
import { ArrowRight, Search, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { db, configured } from "@/lib/supabase";
import type { Category, Listing } from "@/lib/types";
import { toKopecks } from "@/lib/format";
import { ProductCard } from "@/components/card";
import { useFavorites } from "@/components/favorites";
import { Empty, Loading } from "@/components/ui";

const PAGE = 12;
const sorts = { popular: ["sales_count", false, "Популярные"], new: ["created_at", false, "Новые"], cheap: ["price", true, "Сначала дешёвые"], expensive: ["price", false, "Сначала дорогие"], rating: ["seller_rating", false, "По рейтингу продавца"] } as const;

export default function Catalog() {
  const fav = useFavorites();
  const [cats, setCats] = useState<Category[]>([]);
  const [f, setF] = useState({ q: "", cat: "", min: "", max: "", rating: "0", sort: "popular" as keyof typeof sorts, page: 0 });
  const [rows, setRows] = useState<Listing[] | null>(null);
  const [total, setTotal] = useState(0);
  const [fresh, setFresh] = useState<Listing[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const set = (patch: Partial<typeof f>) => setF((s) => ({ ...s, page: 0, ...patch }));

  useEffect(() => {
    if (!configured) return setRows([]);
    db.from("categories").select("*").order("sort").then(({ data }) => setCats(data ?? []));
    db.from("catalog").select("*").eq("status", "active").order("created_at", { ascending: false }).limit(4).then(({ data }) => setFresh((data as Listing[]) ?? []));
  }, []);

  useEffect(() => {
    if (!configured) return;
    let stale = false;
    const t = setTimeout(async () => {
      const [column, ascending] = sorts[f.sort];
      let q = db.from("catalog").select("*", { count: "exact" }).eq("status", "active");
      const text = f.q.replace(/[,()%_*\\"]/g, " ").trim();
      if (text) q = q.or(`service.ilike.%${text}%,title.ilike.%${text}%,description.ilike.%${text}%`);
      if (f.cat) q = q.eq("category_slug", f.cat);
      if (toKopecks(f.min) > 0) q = q.gte("price", toKopecks(f.min));
      if (toKopecks(f.max) > 0) q = q.lte("price", toKopecks(f.max));
      if (+f.rating > 0) q = q.gte("seller_rating", +f.rating);
      const { data, count, error } = await q.order(column, { ascending }).order("id").range(f.page * PAGE, f.page * PAGE + PAGE - 1);
      if (stale) return;
      setError(error?.message ?? ""); setRows((data as Listing[]) ?? []); setTotal(count ?? 0);
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [f]);

  const grid = (list: Listing[]) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {list.map((p) => <ProductCard key={p.id} p={p} fav={fav.ids.has(p.id)} onFav={fav.toggle} />)}
    </div>
  );

  return (
    <div className="space-y-8">
      <section className="card relative overflow-hidden bg-card p-6 md:p-12">
        <h1 className="max-w-md text-3xl leading-tight font-bold md:text-5xl">Подписки от людей для людей</h1>
        <p className="mt-3 max-w-sm text-sm text-muted md:text-base">Покупайте и продавайте подписки на популярные сервисы</p>
        <a href="#catalog" className="btn mt-5">Перейти в каталог <ArrowRight className="size-4" /></a>
        <div aria-hidden className="absolute top-8 right-12 hidden grid-cols-2 gap-4 opacity-90 lg:grid">
          {["♪", "▶", "✦", "☁"].map((s, i) => <span key={s} className={`grid size-20 place-items-center rounded-2xl border border-line bg-raised text-3xl text-accent ${i % 2 ? "translate-y-5" : ""}`}>{s}</span>)}
        </div>
      </section>

      <section id="catalog" className="scroll-mt-20 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Каталог</h2>
          <button className="flex cursor-pointer items-center gap-2 text-sm text-muted" onClick={() => setOpen(!open)} aria-expanded={open}><SlidersHorizontal className="size-4" />Фильтры</button>
        </div>
        <label className="relative block">
          <Search className="absolute top-3 left-3 size-4 text-muted" />
          <input className="input pl-10" placeholder="Поиск по сервисам…" value={f.q} onChange={(e) => set({ q: e.target.value })} maxLength={60} />
        </label>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button className={`chip ${!f.cat ? "chip-on" : ""}`} onClick={() => set({ cat: "" })}>Все категории</button>
          {cats.map((c) => <button key={c.id} className={`chip ${f.cat === c.slug ? "chip-on" : ""}`} onClick={() => set({ cat: c.slug })}>{c.name}</button>)}
        </div>
        {open && (
          <div className="card grid gap-3 p-4 sm:grid-cols-4">
            <input className="input" inputMode="decimal" placeholder="Цена от, ₽" value={f.min} onChange={(e) => set({ min: e.target.value })} />
            <input className="input" inputMode="decimal" placeholder="Цена до, ₽" value={f.max} onChange={(e) => set({ max: e.target.value })} />
            <select className="input" aria-label="Рейтинг продавца" value={f.rating} onChange={(e) => set({ rating: e.target.value })}>
              <option value="0">Любой рейтинг</option><option value="4">От 4.0</option><option value="4.5">От 4.5</option>
            </select>
            <button className="btn-ghost" onClick={() => set({ q: "", cat: "", min: "", max: "", rating: "0" })}>Сбросить</button>
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto">
          {(Object.keys(sorts) as (keyof typeof sorts)[]).map((k) => <button key={k} className={`chip ${f.sort === k ? "chip-on" : ""}`} onClick={() => set({ sort: k })}>{sorts[k][2]}</button>)}
        </div>
        {error && <p className="text-sm text-bad">{error}</p>}
        {rows === null ? <Loading /> : rows.length ? grid(rows) : <Empty text="Предложений пока нет. Станьте первым продавцом." href="/sell" cta="Продать подписку" />}
        {total > PAGE && (
          <div className="flex items-center justify-center gap-4 text-sm">
            <button className="btn-ghost" disabled={!f.page} onClick={() => set({ page: f.page - 1 })}>Назад</button>
            <span className="text-muted">{f.page + 1} из {Math.ceil(total / PAGE)}</span>
            <button className="btn-ghost" disabled={(f.page + 1) * PAGE >= total} onClick={() => set({ page: f.page + 1 })}>Вперёд</button>
          </div>
        )}
      </section>

      {fresh.length > 0 && <section><h2 className="mb-4 text-2xl font-bold">Новые предложения</h2>{grid(fresh)}</section>}

      <Link href="/safe-deals" className="card flex items-center gap-4 bg-card p-4">
        <ShieldCheck className="size-9 shrink-0 text-accent" />
        <span className="mr-auto"><b className="block">Безопасные сделки</b><span className="text-sm text-muted">Деньги резервируются, пока вы не получите доступ</span></span>
        <ArrowRight className="size-5 text-muted" />
      </Link>
    </div>
  );
}

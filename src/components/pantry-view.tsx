"use client";
import { useLang, useT } from "@/components/i18n";
import { Camera, CalendarClock, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { deletePantryItems, setPantryQuantity } from "@/app/actions/pantry";
import type { PantryItem } from "@/lib/data/types";
import { CATEGORIES, CATEGORY_KEYS, resolveIngredient, slug, type Category } from "@/lib/domain/catalog";
import { expiryLabel, freshness, type Freshness } from "@/lib/domain/expiry";
import { formatQuantity } from "@/lib/domain/units";
import { PantryForm } from "./pantry-form";
import { PantryScan } from "./pantry-scan";
import { Photo } from "./photo";
import { useToast } from "./toast";
import { Button, Chip, cx, Empty, IconButton, PageHeader, Sheet } from "./ui";
import Link from "next/link";

type Row = PantryItem & { photoUrl: string | null };
export type Show = "all" | "expiring" | "expired" | "undated";
const DOT: Record<Freshness, string> = { expired: "bg-clay", today: "bg-[#d0752f]", soon: "bg-[#d9a02f]", week: "bg-[#b9bf56]", fresh: "bg-[#7fa35a]", none: "bg-line" };
const inShow = (show: Show, f: Freshness) => show === "all" || (show === "expiring" ? ["today", "soon", "week"].includes(f) : show === "expired" ? f === "expired" : f === "none");

export function PantryView({ items, today, userId, aiReady, initialShow }: { items: Row[]; today: string; userId: string; aiReady: boolean; initialShow: Show }) {
  const t = useT();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<Show>(initialShow);
  const [category, setCategory] = useState<Category | null>(null);
  const [sort, setSort] = useState<"category" | "expiry" | "recent" | "used">(initialShow === "all" ? "category" : "expiry");
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [scanning, setScanning] = useState(false);
  const [removing, setRemoving] = useState<Row[] | null>(null);
  const [busy, start] = useTransition();

  const count = (s: Show) => items.filter((i) => inShow(s, freshness(i.expires_on, today))).length;
  const expired = items.filter((i) => freshness(i.expires_on, today) === "expired");
  const visible = useMemo(() => {
    const q = slug(query);
    const known = q ? resolveIngredient(query)?.key : null;
    const list = items.filter((i) => (!q || slug(i.name).includes(q) || i.item_key === known) && (!category || i.category === category) && inShow(show, freshness(i.expires_on, today)));
    if (sort === "expiry") list.sort((a, b) => (a.expires_on ?? "9999").localeCompare(b.expires_on ?? "9999"));
    if (sort === "recent") list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (sort === "used") list.sort((a, b) => b.use_count - a.use_count);
    return list;
  }, [items, query, category, show, sort, today]);
  const groups = sort === "category" ? CATEGORY_KEYS.flatMap((c) => { const rows = visible.filter((v) => v.category === c); return rows.length ? [[t(CATEGORIES[c]), rows] as const] : []; }) : [["", visible] as const];
  const frequent = items.filter((i) => i.use_count > 0).sort((a, b) => b.use_count - a.use_count).slice(0, 5);
  const recent = [...items].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);

  const remove = (rows: Row[]) => start(async () => {
    const r = await deletePantryItems(rows.map((x) => x.id));
    toast(r.ok ? (rows.length === 1 ? t("{name} removed.", { name: rows[0].name }) : t("{n} items removed.", { n: rows.length })) : r.error, r.ok ? "ok" : "error");
    if (r.ok) setRemoving(null);
  });

  return (
    <>
      <PageHeader title={t("My Pantry")}>
        <Button variant="secondary" onClick={() => setScanning(true)}><Camera size={18} />{t("Scan a photo")}</Button>
        <Button onClick={() => setEditing("new")}><Plus size={18} />{t("Add ingredient")}</Button>
      </PageHeader>

      {!items.length ? (
        <Empty title={t("Let's see what you have")} action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => setEditing("new")}><Plus size={18} />{t("Add an ingredient")}</Button><Button variant="secondary" onClick={() => setScanning(true)}><Camera size={18} />{t("Scan a photo")}</Button></div>}>
          {t("Add a few basics such as eggs, garlic, onions and rice. That's enough to start cooking.")}
        </Empty>
      ) : (
        <div className="space-y-5">
          {expired.length > 0 && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) bg-blush p-5">
              <p className="max-w-xl"><strong>{expired.length === 1 ? t("{name} has expired.", { name: expired[0].name }) : t("{n} ingredients have expired.", { n: expired.length })}</strong>{" "}{t("PantryChef never uses expired food in recipes. When in doubt, throw it out.")}</p>
              <Button variant="danger" size="sm" onClick={() => setRemoving(expired)}><Trash2 size={16} />{t("Clear expired")}</Button>
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="card p-5"><strong className="font-display text-4xl font-normal">{items.length}</strong><p className="text-soft">{t("ingredients in {n} categories", { n: new Set(items.map((i) => i.category)).size })}</p></div>
            <div className="card p-5"><h2 className="font-sans text-sm font-semibold text-soft">{t("Recently added")}</h2><p className="mt-1.5">{recent.map((r) => r.name).join(", ")}</p></div>
            <div className="card p-5"><h2 className="font-sans text-sm font-semibold text-soft">{t("Used most often")}</h2><p className="mt-1.5">{frequent.length ? frequent.map((r) => r.name).join(", ") : t("Finish a recipe in cooking mode and your regulars will show up here.")}</p></div>
          </div>
          {count("expiring") > 0 && (
            <Link href="/discover?go=1" className="card flex items-center gap-4 p-5 hover:shadow-lift"><CalendarClock className="shrink-0 text-honey-ink" /><span><strong>{t("Cook what needs using first.")}</strong> <span className="text-soft">{t("Expiring within a week: {n}. Freeze what you can't get to: meat, bread and most cooked food freeze well.", { n: count("expiring") })}</span></span></Link>
          )}

          <div className="space-y-3">
            <div className="flex gap-2">
              <label className="relative flex-1"><span className="sr-only">{t("Search your pantry")}</span><Search size={18} className="absolute start-3.5 top-1/2 -translate-y-1/2 text-soft" /><input type="search" className="field ps-10" placeholder={t("Search in any language")} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
              <select aria-label={t("Sort by")} className="field w-auto" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="category">{t("By category")}</option><option value="expiry">{t("Expiring first")}</option><option value="recent">{t("Newest first")}</option><option value="used">{t("Most used")}</option></select>
            </div>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {([["all", "All"], ["expiring", "Expiring this week"], ["expired", "Expired"], ["undated", "No date"]] as const).map(([k, l]) => <Chip key={k} active={show === k} onClick={() => setShow(k)}>{t(l)} <span className="tabular-nums opacity-75">{count(k)}</span></Chip>)}
              <span className="mx-1 w-px shrink-0 bg-line" />
              {CATEGORY_KEYS.filter((c) => items.some((i) => i.category === c)).map((c) => <Chip key={c} active={category === c} onClick={() => setCategory(category === c ? null : c)}>{t(CATEGORIES[c])}</Chip>)}
            </div>
          </div>

          {!visible.length && <Empty title={t("Nothing matches")}>{t("Try another word, or clear the filters.")}</Empty>}
          {groups.map(([label, rows]) => rows.length > 0 && (
            <section key={label || "all"}>
              {label && <h2 className="mb-2 mt-7 text-xl">{label}</h2>}
              <ul className="card divide-y divide-line">
                {rows.map((i) => <PantryRow key={i.id} item={i} today={today} onEdit={() => setEditing(i)} onDelete={() => setRemoving([i])} />)}
              </ul>
            </section>
          ))}
        </div>
      )}

      {editing && <PantryForm key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} items={items} today={today} userId={userId} onClose={() => setEditing(null)} />}
      {scanning && <PantryScan aiReady={aiReady} today={today} onClose={() => setScanning(false)} onManual={() => { setScanning(false); setEditing("new"); }} />}
      {removing && (
        <Sheet title={removing.length === 1 ? t("Remove {name}?", { name: removing[0].name }) : t("Remove {n} expired items?", { n: removing.length })} onClose={() => setRemoving(null)}>
          <p className="text-soft">{removing.length === 1 ? t("This takes it out of your pantry.") : removing.map((r) => r.name).join(", ")}</p>
          <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setRemoving(null)}>{t("Keep")}</Button><Button variant="danger" busy={busy} onClick={() => remove(removing)}>{t("Remove")}</Button></div>
        </Sheet>
      )}
    </>
  );
}

function PantryRow({ item, today, onEdit, onDelete }: { item: Row; today: string; onEdit: () => void; onDelete: () => void }) {
  const t = useT();
  const toast = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const lang = useLang();
  const f = freshness(item.expires_on, today);
  const save = async () => {
    const n = Number(draft);
    if (draft === null || draft === "" || !Number.isFinite(n) || n < 0 || n === item.quantity) return setDraft(null);
    const r = await setPantryQuantity(item.id, n);
    if (!r.ok) toast(r.error, "error");
    setDraft(null);
  };
  return (
    <li className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
      {item.photoUrl ? <Photo src={item.photoUrl} alt="" className="size-11 rounded-xl object-cover" /> : <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", DOT[f])} />}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{item.name}</p>
        <p className={cx("truncate text-sm", f === "expired" ? "font-semibold text-clay" : f === "today" || f === "soon" ? "text-honey-ink" : "text-soft")}>{expiryLabel(item.expires_on, today, t, lang)}{item.notes && <span className="font-normal text-soft">, {item.notes}</span>}</p>
      </div>
      {draft === null ? (
        <button type="button" aria-label={t("Change amount of {name}", { name: item.name })} onClick={() => setDraft(String(item.quantity))} className={cx("min-h-10 rounded-full px-3 tabular-nums hover:bg-sand/70", item.quantity === 0 && "text-clay")}>{item.quantity === 0 ? t("None left") : formatQuantity(item.quantity, item.unit)}</button>
      ) : (
        <input autoFocus type="number" inputMode="decimal" min={0} step="any" aria-label={t("Amount of {name} in {unit}", { name: item.name, unit: item.unit })} className="field w-24 text-end" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setDraft(null); }} />
      )}
      <div className="-me-2 flex"><IconButton label={t("Edit {name}", { name: item.name })} onClick={onEdit}><Pencil size={17} /></IconButton><IconButton label={t("Remove {name}", { name: item.name })} onClick={onDelete}><Trash2 size={17} /></IconButton></div>
    </li>
  );
}

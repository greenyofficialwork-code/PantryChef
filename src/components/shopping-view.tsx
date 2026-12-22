"use client";
import { useT } from "@/components/i18n";
import { Plus, Refrigerator, Trash2 } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { addShoppingItems, moveToPantry, removeShoppingItems, setPurchased, updateShoppingItem } from "@/app/actions/shopping";
import type { ShoppingItem } from "@/lib/data/types";
import { CATEGORIES, CATEGORY_KEYS, resolveIngredient } from "@/lib/domain/catalog";
import { addDays } from "@/lib/domain/expiry";
import { formatQuantity, toUnit, UNIT_KEYS, UNITS, type Unit } from "@/lib/domain/units";
import { useToast } from "./toast";
import { Button, buttonClass, cx, Empty, IconButton, PageHeader, Sheet } from "./ui";

export function ShoppingView({ items, today }: { items: ShoppingItem[]; today: string }) {
  const t = useT();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [list, flip] = useOptimistic(items, (all, id: string) => all.map((i) => (i.id === id ? { ...i, purchased_at: i.purchased_at ? null : "now" } : i)));
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<Unit>("pcs");
  const [moving, setMoving] = useState<ShoppingItem[] | null>(null);
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const open = list.filter((i) => !i.purchased_at);
  const bought = list.filter((i) => i.purchased_at);

  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>) => start(async () => { const r = await fn(); if (!r.ok) toast(r.error, "error"); });
  const toggle = (i: ShoppingItem) => start(async () => { flip(i.id); const r = await setPurchased(i.id, !i.purchased_at); if (!r.ok) toast(r.error, "error"); });
  const row = (i: ShoppingItem) => (
    <li key={i.id} className="flex items-center gap-2 pe-2">
      <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-4 ps-5">
        <input type="checkbox" className="size-6 shrink-0 accent-leaf" checked={!!i.purchased_at} onChange={() => toggle(i)} />
        <span className={cx("min-w-0", i.purchased_at && "text-soft line-through")}><span className="block truncate font-medium">{i.name}</span>{i.recipe_title && <span className="block truncate text-sm text-soft">{t("For {recipe_title}", { recipe_title: i.recipe_title })}</span>}</span>
      </label>
      <button type="button" aria-label={t("Change amount of {name}", { name: i.name })} className="min-h-10 shrink-0 rounded-full px-3 text-soft hover:bg-sand/70" onClick={() => setEditing(i)}>{i.quantity == null ? t("Set amount") : formatQuantity(i.quantity, i.unit)}</button>
      <IconButton label={t("Remove {name}", { name: i.name })} disabled={busy} onClick={() => run(() => removeShoppingItems([i.id]))}><Trash2 size={17} /></IconButton>
    </li>
  );

  return (
    <>
      <PageHeader title={t("Shopping List")} />
      <form className="card mb-6 flex flex-wrap gap-2 p-4" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; run(async () => { const r = await addShoppingItems([{ name, quantity: amount ? Number(amount) : null, unit: amount ? unit : null }]); if (r.ok) { setName(""); setAmount(""); } return r; }); }}>
        <input className="field min-w-48 flex-1" aria-label={t("Item to buy")} placeholder={t("Add an item")} maxLength={80} value={name} onChange={(e) => { setName(e.target.value); const c = resolveIngredient(e.target.value); if (c) setUnit(c.unit as Unit); }} />
        <input className="field w-24" type="number" inputMode="decimal" min={0} step="any" aria-label={t("Amount")} placeholder={t("Amount")} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <select className="field w-24" aria-label={t("Unit")} value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>{UNIT_KEYS.map((u) => <option key={u} value={u}>{UNITS[u].label}</option>)}</select>
        <Button type="submit" disabled={!name.trim()} busy={busy}><Plus size={18} />{t("Add")}</Button>
      </form>

      {!list.length && <Empty title={t("Nothing to buy")} action={<Link href="/discover" className={buttonClass()}>{t("Find a recipe")}</Link>}>{t("Open a recipe and add what's missing with one tap.")}</Empty>}
      {CATEGORY_KEYS.map((c) => { const rows = open.filter((i) => i.category === c); return rows.length > 0 && <section key={c} className="mb-6"><h2 className="mb-2 text-xl">{t(CATEGORIES[c])}</h2><ul className="card divide-y divide-line">{rows.map(row)}</ul></section>; })}
      {bought.length > 0 && (
        <section className="mt-9">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">{t("In your basket")}</h2><div className="flex gap-2"><Button size="sm" onClick={() => setMoving(bought)}><Refrigerator size={16} />{t("Move to pantry")}</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => removeShoppingItems(bought.map((b) => b.id)))}>{t("Clear")}</Button></div></div>
          <ul className="card divide-y divide-line">{bought.map(row)}</ul>
        </section>
      )}
      {moving && <MoveSheet items={moving} today={today} onClose={() => setMoving(null)} />}
      {editing && <AmountSheet item={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function AmountSheet({ item, onClose }: { item: ShoppingItem; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [q, setQ] = useState(item.quantity == null ? "" : String(item.quantity));
  const [unit, setUnit] = useState<Unit>(toUnit(item.unit) ?? (resolveIngredient(item.name)?.unit as Unit) ?? "pcs");
  const [busy, start] = useTransition();
  return (
    <Sheet title={t("How much {name}?", { name: item.name })} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await updateShoppingItem(item.id, { quantity: q ? Number(q) : null, unit: q ? unit : null }); if (r.ok) onClose(); else toast(r.error, "error"); }); }}>
        <div className="flex gap-2"><input autoFocus className="field" type="number" inputMode="decimal" min={0} step="any" aria-label={t("Amount")} value={q} onChange={(e) => setQ(e.target.value)} /><select className="field w-28" aria-label={t("Unit")} value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>{UNIT_KEYS.map((u) => <option key={u} value={u}>{UNITS[u].label}</option>)}</select></div>
        <Button type="submit" className="w-full" busy={busy}>{t("Save amount")}</Button>
      </form>
    </Sheet>
  );
}

function MoveSheet({ items, today, onClose }: { items: ShoppingItem[]; today: string; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [rows, setRows] = useState(() => items.map((i) => {
    const known = resolveIngredient(i.name);
    return { id: i.id, name: i.name, quantity: String(i.quantity ?? 1), unit: toUnit(i.unit) ?? (known?.unit as Unit) ?? "pcs", expires_on: known?.shelfDays ? addDays(today, known.shelfDays) : "" };
  }));
  const patch = (id: string, p: Partial<(typeof rows)[number]>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...p } : r)));
  return (
    <Sheet title={t("Move to pantry")} onClose={onClose}>
      <p className="mb-3 text-soft">{t("Check the amounts you actually bought. Dates are typical estimates, so use the one on the package if there is one.")}</p>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="py-3"><p className="mb-2 font-semibold">{r.name}</p>
            <div className="grid grid-cols-[1fr_1fr_1.6fr] gap-2">
              <input className="field" type="number" inputMode="decimal" min={0} step="any" aria-label={t("Amount of {name}", { name: r.name })} value={r.quantity} onChange={(e) => patch(r.id, { quantity: e.target.value })} />
              <select className="field px-2" aria-label={t("Unit for {name}", { name: r.name })} value={r.unit} onChange={(e) => patch(r.id, { unit: e.target.value as Unit })}>{UNIT_KEYS.map((u) => <option key={u} value={u}>{UNITS[u].label}</option>)}</select>
              <input className="field px-2" type="date" aria-label={t("Expiration date for {name}", { name: r.name })} value={r.expires_on} onChange={(e) => patch(r.id, { expires_on: e.target.value })} />
            </div></li>
        ))}
      </ul>
      <Button size="lg" className="mt-4 w-full" busy={busy} onClick={() => start(async () => {
        const r = await moveToPantry(rows.map((x) => ({ id: x.id, quantity: Number(x.quantity), unit: x.unit, expires_on: x.expires_on || null })));
        if (!r.ok) return toast(r.error, "error");
        if (r.data.skipped.length) toast(t("These stay on your list because your pantry measures them differently: {names}.", { names: r.data.skipped.map((s) => `${s.name} (${s.unit})`).join(", ") }), "error");
        else toast(t("Your pantry is up to date."));
        onClose();
      })}>{t("Add to pantry")}</Button>
    </Sheet>
  );
}

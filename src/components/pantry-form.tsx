"use client";
import { useLang, useT } from "@/components/i18n";
import { ImagePlus } from "lucide-react";
import { useId, useState } from "react";
import { addPantryItems, updatePantryItem } from "@/app/actions/pantry";
import type { PantryItem } from "@/lib/data/types";
import { localName, CATALOG, CATEGORIES, CATEGORY_KEYS, ingredientKey, resolveIngredient, searchCatalog, type CatalogItem, type Category } from "@/lib/domain/catalog";
import { addDays, isExpired } from "@/lib/domain/expiry";
import { formatQuantity, UNIT_KEYS, UNITS, type Unit } from "@/lib/domain/units";
import { uploadPhoto } from "@/lib/upload";
import { useToast } from "./toast";
import { Button, Chip, cx, Field, Sheet } from "./ui";

const STARTING: Partial<Record<Unit, string>> = { g: "250", ml: "500", kg: "1" };

export function PantryForm({ item, items, today, userId, onClose }: { item: PantryItem | null; items: PantryItem[]; today: string; userId: string; onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const listId = useId();
  const [name, setName] = useState(item?.name ?? "");
  const [category, setCategory] = useState<Category>(item?.category ?? "other");
  const [quantity, setQuantity] = useState(item ? String(item.quantity) : "1");
  const [unit, setUnit] = useState<Unit>((item?.unit as Unit) ?? "pcs");
  const [expires, setExpires] = useState(item?.expires_on ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [open, setOpen] = useState(false);
  const [browse, setBrowse] = useState<Category | null>(null);
  const [cursor, setCursor] = useState(-1);
  const [busy, setBusy] = useState(false);

  const suggestions = open ? searchCatalog(name, 6) : [];
  const known = resolveIngredient(name);
  const duplicate = items.find((i) => i.id !== item?.id && name.trim() && i.item_key === ingredientKey(name));
  const pick = (c: CatalogItem) => {
    setName(c.name);
    setCategory(c.category);
    setUnit(c.unit as Unit);
    setQuantity(STARTING[c.unit as Unit] ?? "1");
    setOpen(false);
    setBrowse(null);
    setCursor(-1);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const photo_path = photo ? await uploadPhoto(photo, userId, "pantry") : (item?.photo_path ?? null);
      const input = { name, category, quantity: quantity === "" ? NaN : Number(quantity), unit, expires_on: expires || null, notes, photo_path };
      if (item) {
        const r = await updatePantryItem(item.id, input);
        if (!r.ok) throw new Error(r.error);
        toast(t("{name} updated.", { name }));
      } else {
        const r = await addPantryItems([input]);
        if (!r.ok) throw new Error(r.error);
        if (r.data.skipped.length) throw new Error(`You already have ${duplicate?.name ?? name} measured in ${UNITS[r.data.skipped[0].unit as Unit]?.label ?? r.data.skipped[0].unit}. Use that unit, or edit the existing entry.`);
        toast(r.data.merged ? t("Added to the {name} you already have.", { name: duplicate?.name ?? name }) : t("{name} added.", { name }));
      }
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("That didn't save."), "error");
      setBusy(false);
    }
  };

  return (
    <Sheet title={item ? t("Edit {name}", { name: item.name }) : t("Add ingredient")} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="relative">
          <Field label={t("Ingredient")}>
            <input
              className="field" required maxLength={80} autoFocus={!item} autoComplete="off" value={name} placeholder={t("Garlic, bawang, chicken…")}
              role="combobox" aria-expanded={suggestions.length > 0} aria-controls={listId} aria-activedescendant={cursor >= 0 ? `${listId}-${cursor}` : undefined}
              onChange={(e) => { setName(e.target.value); setOpen(true); setCursor(-1); const c = resolveIngredient(e.target.value); if (c && !item) { setCategory(c.category); setUnit(c.unit as Unit); } }}
              onKeyDown={(e) => {
                if (!suggestions.length) return;
                if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => (c + 1) % suggestions.length); }
                if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => (c <= 0 ? suggestions.length : c) - 1); }
                if (e.key === "Enter" && cursor >= 0) { e.preventDefault(); pick(suggestions[cursor]); }
                if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
              }}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
            />
          </Field>
          {suggestions.length > 0 && (
            <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-line bg-white shadow-lift">
              {suggestions.map((s, i) => (
                <li key={s.key} id={`${listId}-${i}`} role="option" aria-selected={i === cursor} onMouseDown={(e) => { e.preventDefault(); pick(s); }} className={cx("flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4", i === cursor ? "bg-sage" : "hover:bg-paper")}>
                  <span>{localName(s.name, lang)}</span><span className="truncate text-sm text-soft">{localName(s.name, lang) !== s.name ? s.name : s.aliases[0] ?? t(CATEGORIES[s.category])}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!item && !name && (
          <div>
            <p className="mb-2 text-sm font-semibold">{t("Or browse by category")}</p>
            <div className="flex flex-wrap gap-2">{CATEGORY_KEYS.map((c) => <Chip key={c} active={browse === c} onClick={() => setBrowse(browse === c ? null : c)}>{t(CATEGORIES[c])}</Chip>)}</div>
            {browse && <div className="mt-3 flex max-h-44 flex-wrap gap-2 overflow-y-auto rounded-xl bg-paper p-3">{CATALOG.filter((c) => c.category === browse).map((c) => <button key={c.key} type="button" onClick={() => pick(c)} className="min-h-10 rounded-full bg-card px-4 text-[15px] shadow-card hover:bg-sage">{localName(c.name, lang)}</button>)}</div>}
          </div>
        )}
        {duplicate && <p className="rounded-xl bg-honey px-4 py-3 text-honey-ink">{item ? t("You already have {name} in your pantry.", { name: duplicate.name }) : isExpired(duplicate.expires_on, today) ? t("Your current {name} has expired, so this will replace it.", { name: duplicate.name }) : t("You already have {unit} of {name}. This will be added to it.", { unit: formatQuantity(duplicate.quantity, duplicate.unit), name: duplicate.name })}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("Amount")}><input className="field" type="number" inputMode="decimal" min={0} step="any" required value={quantity} onChange={(e) => setQuantity(e.target.value)} onFocus={(e) => e.target.select()} /></Field>
          <Field label={t("Unit")}><select className="field" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>{UNIT_KEYS.map((u) => <option key={u} value={u}>{UNITS[u].label}</option>)}</select></Field>
        </div>
        <Field label={t("Category")}><select className="field" value={category} onChange={(e) => setCategory(e.target.value as Category)}>{CATEGORY_KEYS.map((c) => <option key={c} value={c}>{t(CATEGORIES[c])}</option>)}</select></Field>
        <div>
          <Field label={t("Expiration date (optional)")}><input className="field" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /></Field>
          {known?.shelfDays && !expires && <button type="button" onClick={() => setExpires(addDays(today, known.shelfDays!))} className="mt-1 min-h-10 text-start text-sm font-semibold text-leaf">{t("Usually keeps about {shelfDays} days. Use that estimate.", { shelfDays: known.shelfDays })}</button>}
          {known?.shelfDays && expires && <p className="mt-1 text-sm text-soft">{t("The date on the package always beats an estimate.")}</p>}
        </div>
        <Field label={t("Notes (optional)")}><input className="field" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("Opened, bottom shelf…")} /></Field>
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line px-4 text-soft hover:border-soft focus-within:border-leaf">
          <ImagePlus size={19} /><span className="truncate">{photo ? photo.name : item?.photo_path ? t("Replace photo") : t("Add a photo (optional)")}</span>
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        <Button type="submit" size="lg" className="w-full" busy={busy} disabled={!!item && !!duplicate}>{item ? t("Save changes") : t("Add to pantry")}</Button>
      </form>
    </Sheet>
  );
}

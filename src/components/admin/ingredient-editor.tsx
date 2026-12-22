"use client";
import { useState, useTransition } from "react";
import { deleteIngredient, saveIngredient, saveIngredientNames } from "@/app/actions/admin";
import { ALLERGENS, CATEGORIES, CATEGORY_KEYS, type Category } from "@/lib/domain/catalog";
import { UNIT_KEYS, type Unit } from "@/lib/domain/units";
import { LANGUAGES } from "@/lib/i18n/languages";
import { useToast } from "../toast";
import { Button, Chip, Field, PageHeader } from "../ui";

export interface Food { key: string; name: string; category: Category; unit: Unit; shelf_days: number | null; aliases: string[]; parent: string | null; traits: string[]; origin_countries: string[]; description: string; substitutes: string; storage: string; built_in: boolean }
const NEW: Food = { key: "", name: "", category: "other", unit: "g", shelf_days: null, aliases: [], parent: null, traits: [], origin_countries: [], description: "", substitutes: "", storage: "", built_in: false };
const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
/** What diets need to know besides the allergens. */
const DIET_TRAITS = { meat: "Meat", beef: "Beef", pork: "Pork", alcohol: "Alcohol", animal: "Other animal product", high_carb: "High in carbs" };
export function IngredientEditor({ foods, names }: { foods: Food[]; names: { ingredient_key: string; lang: string; names: string[] }[] }) {
  const toast = useToast();
  const [busy, start] = useTransition();
  const [food, setFood] = useState(NEW);
  const [aliases, setAliases] = useState("");
  const [origins, setOrigins] = useState("");
  const [lang, setLang] = useState("es");
  const [local, setLocal] = useState("");
  const [checked, setChecked] = useState(false);
  const known = foods.find((f) => f.key === food.key);
  const pick = (key: string) => { const f = foods.find((x) => x.key === key) ?? NEW; setFood(f); setAliases(f.aliases.join(", ")); setOrigins(f.origin_countries.join(", ")); setLocal(names.find((n) => n.ingredient_key === key && n.lang === lang)?.names.join(", ") ?? ""); setChecked(!!f.key); };
  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) => start(async () => { const r = await fn(); toast(r.ok ? "Saved." : r.error, r.ok ? "ok" : "error"); if (r.ok) after?.(); });
  return (
    <div className="max-w-3xl space-y-7">
      <PageHeader title="Ingredients" />
      <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); run(() => saveIngredient({ ...food, aliases: split(aliases), origin_countries: split(origins).map((o) => o.toUpperCase()) }), () => { if (!known) pick(""); }); }}>
        <Field label={`Ingredient to edit (${foods.length})`}><select className="field" value={food.key} onChange={(e) => pick(e.target.value)}><option value="">New ingredient</option>{foods.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}</select></Field>
        {food.built_in ? <p className="rounded-xl bg-sand px-4 py-3">Built in. Its names, units and allergens are part of the app&apos;s tested safety rules and change in the code, not here.</p> : <>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="English name"><input className="field" required disabled={!!known} maxLength={80} value={food.name} onChange={(e) => setFood({ ...food, name: e.target.value })} /></Field><Field label="Other names, separated by commas"><input className="field" value={aliases} onChange={(e) => setAliases(e.target.value)} /></Field>
            <Field label="Category"><select className="field" value={food.category} onChange={(e) => setFood({ ...food, category: e.target.value as Category })}>{CATEGORY_KEYS.map((c) => <option key={c} value={c}>{CATEGORIES[c]}</option>)}</select></Field><Field label="Usual unit"><select className="field" value={food.unit} onChange={(e) => setFood({ ...food, unit: e.target.value as Unit })}>{UNIT_KEYS.map((u) => <option key={u}>{u}</option>)}</select></Field>
            <Field label="Keeps for (days)"><input className="field" type="number" min={1} value={food.shelf_days ?? ""} onChange={(e) => setFood({ ...food, shelf_days: e.target.value ? Number(e.target.value) : null })} /></Field></div>
          <fieldset><legend className="mb-2 text-sm font-semibold">Contains</legend><div className="flex flex-wrap gap-2">{[...Object.entries(ALLERGENS), ...Object.entries(DIET_TRAITS)].map(([k, l]) => <Chip key={k} active={food.traits.includes(k)} onClick={() => setFood({ ...food, traits: food.traits.includes(k) ? food.traits.filter((x) => x !== k) : [...food.traits, k] })}>{l}</Chip>)}</div></fieldset>
          <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5 accent-leaf" checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>I checked the allergens. Recipes are hidden from people with allergies based on this.</span></label></>}
        <Field label="Countries it's known from, as codes (TH, VN)"><input className="field" value={origins} onChange={(e) => setOrigins(e.target.value)} /></Field>
        <Field label="Description"><textarea className="field" rows={2} maxLength={1000} value={food.description} onChange={(e) => setFood({ ...food, description: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Substitutes"><input className="field" maxLength={500} value={food.substitutes} onChange={(e) => setFood({ ...food, substitutes: e.target.value })} /></Field><Field label="Storage"><input className="field" maxLength={500} value={food.storage} onChange={(e) => setFood({ ...food, storage: e.target.value })} /></Field></div>
        <div className="flex gap-2"><Button type="submit" busy={busy} disabled={!food.built_in && !checked}>Save ingredient</Button>{known && !known.built_in && <Button variant="ghost" className="text-clay" disabled={busy} onClick={() => { if (confirm(`Remove ${food.name}?`)) run(() => deleteIngredient(food.key), () => pick("")); }}>Remove</Button>}</div>
      </form>
      {known && <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); run(() => saveIngredientNames({ key: food.key, lang, names: split(local) })); }}><h2 className="text-2xl">Local names</h2>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Language"><select className="field" value={lang} onChange={(e) => { setLang(e.target.value); setLocal(names.find((n) => n.ingredient_key === food.key && n.lang === e.target.value)?.names.join(", ") ?? ""); }}>{LANGUAGES.filter((l) => !["en", "taglish"].includes(l.code)).map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select></Field><Field label="Names, most common first"><input className="field" dir="auto" value={local} onChange={(e) => setLocal(e.target.value)} /></Field></div><Button type="submit" busy={busy}>Save names</Button></form>}
    </div>
  );
}

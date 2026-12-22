"use client";
import { Plus, X } from "lucide-react";
import { DIFFICULTIES, LEVELS, MEALS, MEAL_LABELS } from "@/lib/domain/recipe";
import type { RecipeForm } from "@/lib/domain/submission";
import { useT } from "./i18n";
import { Button, Chip, Field, IconButton } from "./ui";

export const EMPTY_FORM: RecipeForm = {
  title: "", local_title: null, description: "", country_code: null, cuisine: "", meal_types: ["dinner"], difficulty: "easy", prep_minutes: 10, cook_minutes: 30, rest_minutes: 0, servings: 4, ingredients: "",
  steps: [{ title: "", instruction: "", safety_note: null }, { title: "", instruction: "", safety_note: null }],
};

/** The recipe itself, shared by the contribution form and the admin editor. */
export function RecipeFields({ value: v, onChange, countries, cuisines }: { value: RecipeForm; onChange: (v: RecipeForm) => void; countries: { code: string; name: string }[]; cuisines: { name: string; country_code: string | null }[] }) {
  const t = useT();
  const set = (p: Partial<RecipeForm>) => onChange({ ...v, ...p });
  const step = (i: number, p: Partial<RecipeForm["steps"][number]>) => set({ steps: v.steps.map((s, n) => (n === i ? { ...s, ...p } : s)) });
  const number = (k: "prep_minutes" | "cook_minutes" | "rest_minutes" | "servings", label: string) => <Field label={label}><input className="field" type="number" inputMode="numeric" min={k === "servings" ? 1 : 0} value={v[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} /></Field>;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Recipe name")}><input className="field" required maxLength={160} value={v.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label={t("Its name in the local language")}><input className="field" dir="auto" maxLength={160} value={v.local_title ?? ""} onChange={(e) => set({ local_title: e.target.value })} /></Field>
        <Field label={t("Country")}><select className="field" value={v.country_code ?? ""} onChange={(e) => { const code = e.target.value || null; const local = cuisines.find((c) => c.country_code === code); set({ country_code: code, cuisine: local && !v.cuisine ? local.name : v.cuisine }); }}><option value="">{t("Choose…")}</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
        <Field label={t("Cuisine")}><input className="field" required maxLength={60} list="cuisine-names" value={v.cuisine} onChange={(e) => set({ cuisine: e.target.value })} /><datalist id="cuisine-names">{cuisines.map((c) => <option key={c.name} value={c.name} />)}</datalist></Field>
      </div>
      <Field label={t("Describe it in a sentence")}><textarea className="field" rows={2} required maxLength={500} value={v.description} onChange={(e) => set({ description: e.target.value })} /></Field>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("Meals")}>{MEALS.map((m) => <Chip key={m} active={v.meal_types.includes(m)} onClick={() => set({ meal_types: v.meal_types.includes(m) ? v.meal_types.filter((x) => x !== m) : [...v.meal_types, m] })}>{t(MEAL_LABELS[m])}</Chip>)}</div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {number("servings", t("Servings"))}{number("prep_minutes", t("Prep (min)"))}{number("cook_minutes", t("Cooking (min)"))}{number("rest_minutes", t("Resting (min)"))}
        <Field label={t("Difficulty")}><select className="field" value={v.difficulty} onChange={(e) => set({ difficulty: e.target.value as RecipeForm["difficulty"] })}>{DIFFICULTIES.map((d) => <option key={d} value={d}>{t(LEVELS[d])}</option>)}</select></Field>
      </div>
      <Field label={t("Ingredients, one per line")} hint={t("For example: 500 g Chicken, diced. Start a line with ? if it's optional.")}><textarea className="field" rows={8} required value={v.ingredients} onChange={(e) => set({ ingredients: e.target.value })} /></Field>
      <fieldset className="space-y-3"><legend className="mb-2 text-sm font-semibold">{t("Steps")}</legend>
        <p className="text-sm text-soft">{t("Write times into the text, such as “simmer for 20 minutes”, and a timer appears by itself.")}</p>
        {v.steps.map((s, i) => (
          <div key={i} className="flex gap-2 rounded-2xl border border-line p-3">
            <div className="min-w-0 flex-1 space-y-2">
              <input className="field" aria-label={t("Step {n} title", { n: i + 1 })} placeholder={t("Short title (optional)")} maxLength={120} value={s.title} onChange={(e) => step(i, { title: e.target.value })} />
              <textarea className="field" rows={2} aria-label={t("Step {n} instructions", { n: i + 1 })} placeholder={t("What to do")} maxLength={1500} value={s.instruction} onChange={(e) => step(i, { instruction: e.target.value })} />
              <input className="field" aria-label={t("Step {n} safety note", { n: i + 1 })} placeholder={t("Food safety note, such as a safe temperature (optional)")} maxLength={400} value={s.safety_note ?? ""} onChange={(e) => step(i, { safety_note: e.target.value })} />
            </div>
            <IconButton label={t("Remove step {n}", { n: i + 1 })} disabled={v.steps.length <= 2} onClick={() => set({ steps: v.steps.filter((_, n) => n !== i) })}><X size={18} /></IconButton>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => set({ steps: [...v.steps, { title: "", instruction: "", safety_note: null }] })}><Plus size={16} />{t("Add a step")}</Button>
      </fieldset>
    </div>
  );
}

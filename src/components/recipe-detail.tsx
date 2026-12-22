"use client";
import { useLang, useT } from "@/components/i18n";
import { Check, ChefHat, CircleHelp, FolderPlus, Heart, ImagePlus, Minus, Plus, ShieldAlert, ShoppingBasket, Timer, Trash2, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createCollection, deleteRecipe, markViewed, setInCollection, updateRecipe } from "@/app/actions/recipes";
import { addShoppingItems } from "@/app/actions/shopping";
import type { Collection, CookingSession, PantryItem, Profile, RecipeRow } from "@/lib/data/types";
import { localName } from "@/lib/domain/catalog";
import { convertedAmount, withTemperatures } from "@/lib/domain/measure";
import { listName, localizeRecipe } from "@/lib/domain/translation";
import { formatClock, formatMinutes } from "@/lib/domain/duration";
import { matchRecipe, usableSubstitutions, type IngredientMatch } from "@/lib/domain/matching";
import { LEVELS, MEAL_LABELS, TAG_LABELS } from "@/lib/domain/recipe";
import { conflicts, needsLabelCheck } from "@/lib/domain/safety";
import { formatQuantity, toUnit } from "@/lib/domain/units";
import { timerStore } from "@/lib/timers/store";
import { RecipeStory, type LibraryInfo } from "./recipe-story";
import { needsTranslation, useTranslation } from "./use-translation";
import { MatchBadge, RecipeImage } from "./recipe-card";
import { Stars } from "./stars";
import { useToast } from "./toast";
import { Button, buttonClass, cx, IconButton, Sheet } from "./ui";

const STATUS = {
  available: { icon: Check, tone: "text-leaf", label: "Available" },
  unverified: { icon: CircleHelp, tone: "text-honey-ink", label: "You have it, check the amount" },
  low: { icon: TriangleAlert, tone: "text-honey-ink", label: "Not enough" },
  missing: { icon: X, tone: "text-clay", label: "Missing" },
};

export function RecipeDetail({ recipe, imageUrl, pantry, today, profile, collections, session, aiReady, info }: { info: LibraryInfo; recipe: RecipeRow; imageUrl: string | null; pantry: PantryItem[]; today: string; profile: Profile; collections: Collection[]; session: CookingSession | null; aiReady: boolean }) {
  const t = useT();
  const lang = useLang();
  /** Safety checks, matching and amounts always use the original. Only the words on screen are translated. */
  const original = recipe.data;
  const { translation, status, retry } = useTranslation(recipe, info?.translation ?? null, aiReady);
  const [showOriginal, setShowOriginal] = useState(false);
  const data = useMemo(() => (showOriginal ? original : localizeRecipe(original, translation, lang)), [showOriginal, original, translation, lang]);
  const units = profile.units;
  const toast = useToast();
  const [servings, setServings] = useState(session?.servings ?? data.servings);
  const [liked, setLiked] = useState(recipe.is_favorite);
  const [notes, setNotes] = useState(recipe.notes);
  const [makePhoto, setMakePhoto] = useState(false);
  const [sheet, setSheet] = useState<"collections" | "delete" | null>(null);
  const [busy, start] = useTransition();
  useEffect(() => void markViewed(recipe.id).catch(() => {}), [recipe.id]);

  const match = useMemo(() => matchRecipe(original, pantry, today, servings), [original, pantry, today, servings]);
  const subs = useMemo(() => usableSubstitutions(original, pantry, today, profile), [original, pantry, today, profile]);
  const names = original.ingredients.map((i) => i.name);
  const danger = conflicts(names, profile);
  const check = needsLabelCheck(names, profile);

  const shownName = (m: IngredientMatch) => data.ingredients[original.ingredients.indexOf(m.ingredient)]?.name ?? localName(m.ingredient.name, lang);
  const save = async (patch: Parameters<typeof updateRecipe>[1], undo?: () => void) => {
    const r = await updateRecipe(recipe.id, patch);
    if (!r.ok) { undo?.(); toast(r.error, "error"); }
    return r.ok;
  };
  const buy = (items: IngredientMatch[]) => start(async () => {
    const r = await addShoppingItems(items.map((m) => ({ name: listName(shownName(m), m.ingredient.key, m.ingredient.name), quantity: m.shortBy ?? m.quantity, unit: toUnit(m.ingredient.unit), recipe_title: recipe.title })));
    toast(r.ok ? (items.length === 1 ? t("{name} added to your shopping list.", { name: shownName(items[0]) }) : t("{n} items added to your shopping list.", { n: items.length })) : r.error, r.ok ? "ok" : "error");
  });
  const n = data.nutrition;

  return (
    <article className="mx-auto max-w-4xl space-y-9">
      <header>
        <RecipeImage id={recipe.id} data={data} url={imageUrl} generate={makePhoto} onFail={(m) => { setMakePhoto(false); toast(m, "error"); }} className="aspect-3/2 rounded-[1.75rem] sm:aspect-2/1" />
        <div className="mt-6 flex items-start justify-between gap-4">
          <div><MatchBadge match={match} long /><h1 className="mt-3 text-4xl sm:text-5xl">{data.title}</h1>{data.local_title && data.local_title.toLowerCase() !== data.title.toLowerCase() && <p className="mt-1 font-display text-2xl text-soft"><bdi>{data.local_title}</bdi></p>}</div>
          <div className="flex shrink-0">
            <IconButton label={liked ? t("Remove from favorites") : t("Save to favorites")} aria-pressed={liked} className="text-clay" onClick={() => { const v = !liked; setLiked(v); void save({ is_favorite: v }, () => setLiked(!v)); }}><Heart fill={liked ? "currentColor" : "none"} /></IconButton>
            <IconButton label={t("Add to a collection")} onClick={() => setSheet("collections")}><FolderPlus /></IconButton>
            <IconButton label={t("Delete recipe")} onClick={() => setSheet("delete")}><Trash2 size={20} /></IconButton>
          </div>
        </div>
        <p className="mt-3 max-w-2xl text-lg text-soft">{data.description}</p>
        <p className="mt-3 text-[15px] text-soft">{[data.cuisine, ...data.meal_types.map((m) => t(MEAL_LABELS[m])), ...data.tags.map((g) => t(TAG_LABELS[g]))].join(", ")}</p>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-5 sm:grid-cols-4">
          {[["Prep", formatMinutes(data.prep_minutes, lang)], ["Cooking", formatMinutes(data.cook_minutes, lang)], ["Total", formatMinutes(data.total_minutes, lang) + (data.rest_minutes ? ` (${t("Resting")}: ${formatMinutes(data.rest_minutes, lang)})` : "")], ["Difficulty", t(LEVELS[data.difficulty])]].map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{t(k as string)}</dt><dd className="text-lg font-semibold first-letter:uppercase">{v}</dd></div>)}
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/cook/${recipe.id}?servings=${servings}`} className={buttonClass("primary", "lg")}><ChefHat size={22} />{session ? t("Continue from step {n}", { n: session.current_step + 1 }) : t("Start cooking")}</Link>
          {aiReady && !imageUrl && !makePhoto && <Button variant="outline" size="lg" onClick={() => setMakePhoto(true)}><ImagePlus size={20} />{t("Create a photo")}</Button>}
        </div>
      </header>

      {needsTranslation(original, lang) && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sage px-5 py-3 text-leaf-deep">
          <p>{translation ? t("Translated automatically. Amounts and timers come from the original.") : status === "working" ? t("Translating this recipe…") : status === "failed" ? t("The translation didn't work. You're seeing the original.") : t("This recipe is shown in its original language.")}</p>
          {translation ? <Button variant="ghost" size="sm" onClick={() => setShowOriginal((v) => !v)}>{showOriginal ? t("Show translation") : t("Show original")}</Button> : status === "failed" && <Button variant="ghost" size="sm" onClick={retry}>{t("Try again")}</Button>}
        </div>
      )}
      {danger.length > 0 && <p role="alert" className="flex gap-3 rounded-2xl bg-clay p-5 text-white"><ShieldAlert className="shrink-0" /><span><strong>{t("This doesn't suit your profile.")}</strong>{" "}{t("Your allergies or diet rule out {names}.", { names: danger.map((d) => localName(d, lang)).join(", ") })}</span></p>}
      {check.length > 0 && <p className="flex gap-3 rounded-2xl bg-honey p-5 text-honey-ink"><ShieldAlert className="shrink-0" /><span><strong>{t("Check the label:")}</strong> {check.map((c) => localName(c, lang)).join(", ")}. {t("PantryChef can't tell whether this suits your allergies or diet.")}</span></p>}

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-3xl">{t("Ingredients")}</h2>
          <div className="flex items-center gap-1 rounded-full bg-card p-1 shadow-card" role="group" aria-label={t("Servings")}>
            <IconButton label={t("Fewer servings")} disabled={servings <= 1} onClick={() => setServings((s) => Math.max(1, Math.ceil(s) - 1))}><Minus size={18} /></IconButton>
            <output className="min-w-24 text-center font-semibold" aria-live="polite">{servings === 1 ? t("1 serving") : t("{n} servings", { n: servings })}</output>
            <IconButton label={t("More servings")} disabled={servings >= 50} onClick={() => setServings((s) => Math.min(50, Math.floor(s) + 1))}><Plus size={18} /></IconButton>
          </div>
        </div>
        {session && servings !== session.servings && <p className="mt-2 text-sm text-soft">{t("Your cooking session in progress stays at {servings} servings.", { servings: session.servings })}</p>}
        <ul className="card mt-4 divide-y divide-line">
          {match.items.map((m, idx) => {
            const s = STATUS[m.status];
            return (
              <li key={idx} className="flex items-center gap-3 px-4 py-3 sm:px-5" data-status={m.status}>
                <s.icon size={20} className={cx("shrink-0", s.tone)} aria-label={t(s.label)} />
                <div className="min-w-0 flex-1">
                  <p><strong className="font-semibold">{formatQuantity(m.quantity, m.ingredient.unit)}</strong>{convertedAmount(m.quantity, m.ingredient.unit, m.ingredient.key, units) && <span className="text-soft"> ({convertedAmount(m.quantity, m.ingredient.unit, m.ingredient.key, units)})</span>} {shownName(m)}{(data.ingredients[idx]?.preparation ?? null) && <span className="text-soft">, {data.ingredients[idx].preparation}</span>}{m.ingredient.optional && <span className="text-soft">{" "}{t("(optional)")}</span>}</p>
                  {m.status !== "available" && <p className={cx("text-sm", s.tone)}>{m.expiredOnly ? t("Yours has expired. Don't use it.") : m.status === "low" ? t("You need {unit} more", { unit: formatQuantity(m.shortBy, m.ingredient.unit) }) : m.status === "unverified" ? t("You have {unit}. Check it's enough", { unit: formatQuantity(m.pantryItem!.quantity, m.pantryItem!.unit) }) : t("Not in your pantry")}</p>}
                  {m.expiringSoon && <p className="text-sm text-honey-ink">{t("Good choice: yours needs using soon")}</p>}
                </div>
                {(m.status === "missing" || m.status === "low") && <IconButton label={t("Add {name} to shopping list", { name: shownName(m) })} disabled={busy} onClick={() => buy([m])}><ShoppingBasket size={19} /></IconButton>}
              </li>
            );
          })}
        </ul>
        {match.missing.length > 0 && <Button className="mt-4" variant="secondary" busy={busy} onClick={() => buy(match.missing)}><ShoppingBasket size={18} />{t("Add {n} missing to shopping list", { n: match.missing.length })}</Button>}
        <p className="mt-3 text-sm text-soft">{t("You have {n} of {total} required ingredients.", { n: match.availableCount, total: match.requiredCount })}{servings !== data.servings && ` ${t("Cooking times may need adjusting for a different batch size.")}`}</p>
      </section>

      {subs.length > 0 && (
        <section>
          <h2 className="mb-4 text-3xl">{t("Substitutions")}</h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {subs.map((raw) => { const s = { ...raw, ...(data.substitutions[original.substitutions.findIndex((x) => x.ingredient === raw.ingredient && x.substitute === raw.substitute)] ?? {}) }; return s; }).map((s, i) => (
              <li key={i} className="card p-5">
                <p className="font-semibold">{s.substitute ? <>{s.ingredient} → {s.substitute}{s.ratio && <span className="font-normal text-soft"> ({s.ratio})</span>}</> : t("{ingredient}: no good substitute", { ingredient: s.ingredient })}</p>
                <p className="mt-1 text-soft">{s.effect}</p>
                {s.inPantry && <p className="mt-2 text-sm font-semibold text-leaf">{t("You have this")}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-3xl">{t("Method")}</h2>
        <ol className="space-y-4">
          {data.steps.map((s) => (
            <li key={s.number} className="card flex gap-4 p-5 sm:gap-6 sm:p-6">
              <span aria-hidden className="min-w-5 font-display text-3xl text-leaf">{s.number}</span>
              <div className="min-w-0 flex-1">
                <h3 className="font-sans text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-lg">{withTemperatures(s.instruction, units)}</p>
                {s.temperature && <p className="mt-2"><strong>{t("Temperature:")}</strong> {withTemperatures(s.temperature, units)}</p>}
                {s.doneness_cue && <p className="mt-2 text-soft">{t("Ready when: {doneness_cue}", { doneness_cue: s.doneness_cue })}</p>}
                {s.safety_note && <p className="mt-2 flex gap-2 text-honey-ink"><ShieldAlert size={18} className="mt-1 shrink-0" />{withTemperatures(s.safety_note, units)}</p>}
                {s.timer_seconds && <Button className="mt-4" variant="secondary" onClick={() => { timerStore.start({ name: s.timer_label!, seconds: s.timer_seconds!, recipeId: recipe.id, recipeTitle: recipe.title, step: s.number }); toast(t("{timer_label} timer started.", { timer_label: s.timer_label })); }}><Timer size={18} />{t("Start {time} timer", { time: formatClock(s.timer_seconds) })}</Button>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <RecipeStory recipe={original} info={info} />

      {n.calories > 0 && <section>
        <h2 className="mb-4 text-3xl">{t("Nutrition per serving")}</h2>
        <dl className="card grid grid-cols-3 gap-y-5 p-5 text-center sm:grid-cols-6">
          {[["Calories", n.calories], ["Protein", `${n.protein_g} g`], ["Carbs", `${n.carbs_g} g`], ["Fat", `${n.fat_g} g`], ["Fiber", `${n.fiber_g} g`], ["Sugar", `${n.sugar_g} g`]].map(([k, v]) => <div key={k}><dd className="font-display text-2xl">{v}</dd><dt className="text-sm text-soft">{t(k as string)}</dt></div>)}
        </dl>
        <p className="mt-2 text-sm text-soft">{t("Estimates only. Brands, portions and cooking methods change these numbers, so don't rely on them for medical decisions.")}</p>
      </section>}

      <section className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-2xl">{t("Your verdict")}</h2>
        <Stars value={recipe.rating} onChange={(rating) => void save({ rating })} />
        <label className="block"><span className="mb-1.5 block font-semibold">{t("Personal notes")}</span><textarea className="field" rows={3} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("What you'd change next time")} /></label>
        {notes !== recipe.notes && <Button size="sm" onClick={async () => { if (await save({ notes })) toast(t("Notes saved.")); }}>{t("Save notes")}</Button>}
      </section>

      {sheet === "collections" && <CollectionsSheet recipeId={recipe.id} collections={collections} onClose={() => setSheet(null)} />}
      {sheet === "delete" && (
        <Sheet title={t("Delete this recipe?")} onClose={() => setSheet(null)}>
          <p className="text-soft">{t("Your notes and rating for {title} go with it. It stays in your cooking history.", { title: data.title })}</p>
          <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setSheet(null)}>{t("Keep it")}</Button><Button variant="danger" busy={busy} onClick={() => start(async () => { const r = await deleteRecipe(recipe.id); if (r && !r.ok) toast(r.error, "error"); })}>{t("Delete")}</Button></div>
        </Sheet>
      )}
    </article>
  );
}

function CollectionsSheet({ recipeId, collections, onClose }: { recipeId: string; collections: Collection[]; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, start] = useTransition();
  return (
    <Sheet title={t("Collections")} onClose={onClose}>
      <ul className="divide-y divide-line">
        {collections.map((c) => (
          <li key={c.id}><label className="flex min-h-13 items-center gap-3"><input type="checkbox" disabled={busy} className="size-5 accent-leaf" checked={c.recipeIds.includes(recipeId)} onChange={(e) => { const on = e.target.checked; start(async () => { const r = await setInCollection(c.id, recipeId, on); if (!r.ok) toast(r.error, "error"); }); }} />{c.name}</label></li>
        ))}
      </ul>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await createCollection(name, recipeId); if (r.ok) setName(""); else toast(r.error, "error"); }); }}>
        <input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={t("New collection, such as Weeknights")} aria-label={t("New collection name")} />
        <Button type="submit" busy={busy} disabled={!name.trim()}>{t("Create")}</Button>
      </form>
    </Sheet>
  );
}

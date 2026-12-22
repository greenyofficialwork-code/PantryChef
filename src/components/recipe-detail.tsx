"use client";
import { Check, ChefHat, CircleHelp, FolderPlus, Heart, ImagePlus, Minus, Plus, ShieldAlert, ShoppingBasket, Timer, Trash2, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createCollection, deleteRecipe, markViewed, setInCollection, updateRecipe } from "@/app/actions/recipes";
import { addShoppingItems } from "@/app/actions/shopping";
import type { Collection, CookingSession, PantryItem, Profile, RecipeRow } from "@/lib/data/types";
import { formatClock, formatMinutes } from "@/lib/domain/duration";
import { matchRecipe, usableSubstitutions, type IngredientMatch } from "@/lib/domain/matching";
import { MEAL_LABELS, TAG_LABELS } from "@/lib/domain/recipe";
import { conflicts, needsLabelCheck } from "@/lib/domain/safety";
import { formatQuantity, toUnit } from "@/lib/domain/units";
import { timerStore } from "@/lib/timers/store";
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

export function RecipeDetail({ recipe, imageUrl, pantry, today, profile, collections, session, aiReady }: { recipe: RecipeRow; imageUrl: string | null; pantry: PantryItem[]; today: string; profile: Profile; collections: Collection[]; session: CookingSession | null; aiReady: boolean }) {
  const data = recipe.data;
  const toast = useToast();
  const [servings, setServings] = useState(session?.servings ?? data.servings);
  const [liked, setLiked] = useState(recipe.is_favorite);
  const [notes, setNotes] = useState(recipe.notes);
  const [makePhoto, setMakePhoto] = useState(false);
  const [sheet, setSheet] = useState<"collections" | "delete" | null>(null);
  const [busy, start] = useTransition();
  useEffect(() => void markViewed(recipe.id).catch(() => {}), [recipe.id]);

  const match = useMemo(() => matchRecipe(data, pantry, today, servings), [data, pantry, today, servings]);
  const subs = useMemo(() => usableSubstitutions(data, pantry, today, profile), [data, pantry, today, profile]);
  const names = data.ingredients.map((i) => i.name);
  const danger = conflicts(names, profile);
  const check = needsLabelCheck(names, profile);

  const save = async (patch: Parameters<typeof updateRecipe>[1], undo?: () => void) => {
    const r = await updateRecipe(recipe.id, patch);
    if (!r.ok) { undo?.(); toast(r.error, "error"); }
    return r.ok;
  };
  const buy = (items: IngredientMatch[]) => start(async () => {
    const r = await addShoppingItems(items.map((m) => ({ name: m.ingredient.name, quantity: m.shortBy ?? m.quantity, unit: toUnit(m.ingredient.unit), recipe_title: recipe.title })));
    toast(r.ok ? (items.length === 1 ? `${items[0].ingredient.name} added to your shopping list.` : `${items.length} items added to your shopping list.`) : r.error, r.ok ? "ok" : "error");
  });
  const n = data.nutrition;

  return (
    <article className="mx-auto max-w-4xl space-y-9">
      <header>
        <RecipeImage id={recipe.id} data={data} url={imageUrl} generate={makePhoto} onFail={(m) => { setMakePhoto(false); toast(m, "error"); }} className="aspect-3/2 rounded-[1.75rem] sm:aspect-2/1" />
        <div className="mt-6 flex items-start justify-between gap-4">
          <div><MatchBadge match={match} long /><h1 className="mt-3 text-4xl sm:text-5xl">{data.title}</h1></div>
          <div className="flex shrink-0">
            <IconButton label={liked ? "Remove from favorites" : "Save to favorites"} aria-pressed={liked} className="text-clay" onClick={() => { const v = !liked; setLiked(v); void save({ is_favorite: v }, () => setLiked(!v)); }}><Heart fill={liked ? "currentColor" : "none"} /></IconButton>
            <IconButton label="Add to a collection" onClick={() => setSheet("collections")}><FolderPlus /></IconButton>
            <IconButton label="Delete recipe" onClick={() => setSheet("delete")}><Trash2 size={20} /></IconButton>
          </div>
        </div>
        <p className="mt-3 max-w-2xl text-lg text-soft">{data.description}</p>
        <p className="mt-3 text-[15px] text-soft">{[data.cuisine, ...data.meal_types.map((m) => MEAL_LABELS[m]), ...data.tags.map((t) => TAG_LABELS[t])].join(", ")}</p>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-5 sm:grid-cols-4">
          {[["Prep", formatMinutes(data.prep_minutes)], ["Cooking", formatMinutes(data.cook_minutes)], ["Total", formatMinutes(data.total_minutes) + (data.rest_minutes ? `, with ${formatMinutes(data.rest_minutes)} resting` : "")], ["Difficulty", data.difficulty]].map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className="text-lg font-semibold first-letter:uppercase">{v}</dd></div>)}
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/cook/${recipe.id}?servings=${servings}`} className={buttonClass("primary", "lg")}><ChefHat size={22} />{session ? `Continue from step ${session.current_step + 1}` : "Start cooking"}</Link>
          {aiReady && !imageUrl && !makePhoto && <Button variant="outline" size="lg" onClick={() => setMakePhoto(true)}><ImagePlus size={20} />Create a photo</Button>}
        </div>
      </header>

      {danger.length > 0 && <p role="alert" className="flex gap-3 rounded-2xl bg-clay p-5 text-white"><ShieldAlert className="shrink-0" /><span><strong>This doesn&apos;t suit your profile.</strong> Your allergies or diet rule out {danger.join(", ")}.</span></p>}
      {check.length > 0 && <p className="flex gap-3 rounded-2xl bg-honey p-5 text-honey-ink"><ShieldAlert className="shrink-0" /><span><strong>Check the label:</strong> {check.join(", ")}. PantryChef can&apos;t tell whether {check.length === 1 ? "this suits" : "these suit"} your allergies or diet.</span></p>}

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-3xl">Ingredients</h2>
          <div className="flex items-center gap-1 rounded-full bg-card p-1 shadow-card" role="group" aria-label="Servings">
            <IconButton label="Fewer servings" disabled={servings <= 1} onClick={() => setServings((s) => Math.max(1, Math.ceil(s) - 1))}><Minus size={18} /></IconButton>
            <output className="min-w-24 text-center font-semibold" aria-live="polite">{servings} serving{servings === 1 ? "" : "s"}</output>
            <IconButton label="More servings" disabled={servings >= 50} onClick={() => setServings((s) => Math.min(50, Math.floor(s) + 1))}><Plus size={18} /></IconButton>
          </div>
        </div>
        {session && servings !== session.servings && <p className="mt-2 text-sm text-soft">Your cooking session in progress stays at {session.servings} servings.</p>}
        <ul className="card mt-4 divide-y divide-line">
          {match.items.map((m, idx) => {
            const s = STATUS[m.status];
            return (
              <li key={idx} className="flex items-center gap-3 px-4 py-3 sm:px-5" data-status={m.status}>
                <s.icon size={20} className={cx("shrink-0", s.tone)} aria-label={s.label} />
                <div className="min-w-0 flex-1">
                  <p><strong className="font-semibold">{formatQuantity(m.quantity, m.ingredient.unit)}</strong> {m.ingredient.name}{m.ingredient.preparation && <span className="text-soft">, {m.ingredient.preparation}</span>}{m.ingredient.optional && <span className="text-soft"> (optional)</span>}</p>
                  {m.status !== "available" && <p className={cx("text-sm", s.tone)}>{m.expiredOnly ? "Yours has expired. Don't use it." : m.status === "low" ? `You need ${formatQuantity(m.shortBy, m.ingredient.unit)} more` : m.status === "unverified" ? `You have ${formatQuantity(m.pantryItem!.quantity, m.pantryItem!.unit)}. Check it's enough` : "Not in your pantry"}</p>}
                  {m.expiringSoon && <p className="text-sm text-honey-ink">Good choice: yours needs using soon</p>}
                </div>
                {(m.status === "missing" || m.status === "low") && <IconButton label={`Add ${m.ingredient.name} to shopping list`} disabled={busy} onClick={() => buy([m])}><ShoppingBasket size={19} /></IconButton>}
              </li>
            );
          })}
        </ul>
        {match.missing.length > 0 && <Button className="mt-4" variant="secondary" busy={busy} onClick={() => buy(match.missing)}><ShoppingBasket size={18} />Add {match.missing.length} missing to shopping list</Button>}
        <p className="mt-3 text-sm text-soft">You have {match.availableCount} of {match.requiredCount} required ingredients.{servings !== data.servings && " Cooking times may need adjusting for a different batch size."}</p>
      </section>

      {subs.length > 0 && (
        <section>
          <h2 className="mb-4 text-3xl">Substitutions</h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {subs.map((s, i) => (
              <li key={i} className="card p-5">
                <p className="font-semibold">{s.substitute ? <>{s.ingredient} → {s.substitute}{s.ratio && <span className="font-normal text-soft"> ({s.ratio})</span>}</> : <>{s.ingredient}: no good substitute</>}</p>
                <p className="mt-1 text-soft">{s.effect}</p>
                {s.inPantry && <p className="mt-2 text-sm font-semibold text-leaf">You have this</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-3xl">Method</h2>
        <ol className="space-y-4">
          {data.steps.map((s) => (
            <li key={s.number} className="card flex gap-4 p-5 sm:gap-6 sm:p-6">
              <span aria-hidden className="min-w-5 font-display text-3xl text-leaf">{s.number}</span>
              <div className="min-w-0 flex-1">
                <h3 className="font-sans text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-lg">{s.instruction}</p>
                {s.temperature && <p className="mt-2"><strong>Temperature:</strong> {s.temperature}</p>}
                {s.doneness_cue && <p className="mt-2 text-soft">Ready when: {s.doneness_cue}</p>}
                {s.safety_note && <p className="mt-2 flex gap-2 text-honey-ink"><ShieldAlert size={18} className="mt-1 shrink-0" />{s.safety_note}</p>}
                {s.timer_seconds && <Button className="mt-4" variant="secondary" onClick={() => { timerStore.start({ name: s.timer_label!, seconds: s.timer_seconds!, recipeId: recipe.id, recipeTitle: recipe.title, step: s.number }); toast(`${s.timer_label} timer started.`); }}><Timer size={18} />Start {formatClock(s.timer_seconds)} timer</Button>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="mb-4 text-3xl">Nutrition per serving</h2>
        <dl className="card grid grid-cols-3 gap-y-5 p-5 text-center sm:grid-cols-6">
          {[["Calories", n.calories], ["Protein", `${n.protein_g} g`], ["Carbs", `${n.carbs_g} g`], ["Fat", `${n.fat_g} g`], ["Fiber", `${n.fiber_g} g`], ["Sugar", `${n.sugar_g} g`]].map(([k, v]) => <div key={k}><dd className="font-display text-2xl">{v}</dd><dt className="text-sm text-soft">{k}</dt></div>)}
        </dl>
        <p className="mt-2 text-sm text-soft">Estimates only. Brands, portions and cooking methods change these numbers, so don&apos;t rely on them for medical decisions.</p>
      </section>

      <section className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-2xl">Your verdict</h2>
        <Stars value={recipe.rating} onChange={(rating) => void save({ rating })} />
        <label className="block"><span className="mb-1.5 block font-semibold">Personal notes</span><textarea className="field" rows={3} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What you'd change next time" /></label>
        {notes !== recipe.notes && <Button size="sm" onClick={async () => { if (await save({ notes })) toast("Notes saved."); }}>Save notes</Button>}
      </section>

      {sheet === "collections" && <CollectionsSheet recipeId={recipe.id} collections={collections} onClose={() => setSheet(null)} />}
      {sheet === "delete" && (
        <Sheet title="Delete this recipe?" onClose={() => setSheet(null)}>
          <p className="text-soft">Your notes and rating for {data.title} go with it. It stays in your cooking history.</p>
          <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setSheet(null)}>Keep it</Button><Button variant="danger" busy={busy} onClick={() => start(async () => { const r = await deleteRecipe(recipe.id); if (r && !r.ok) toast(r.error, "error"); })}>Delete</Button></div>
        </Sheet>
      )}
    </article>
  );
}

function CollectionsSheet({ recipeId, collections, onClose }: { recipeId: string; collections: Collection[]; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, start] = useTransition();
  return (
    <Sheet title="Collections" onClose={onClose}>
      <ul className="divide-y divide-line">
        {collections.map((c) => (
          <li key={c.id}><label className="flex min-h-13 items-center gap-3"><input type="checkbox" disabled={busy} className="size-5 accent-leaf" checked={c.recipeIds.includes(recipeId)} onChange={(e) => { const on = e.target.checked; start(async () => { const r = await setInCollection(c.id, recipeId, on); if (!r.ok) toast(r.error, "error"); }); }} />{c.name}</label></li>
        ))}
      </ul>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await createCollection(name, recipeId); if (r.ok) setName(""); else toast(r.error, "error"); }); }}>
        <input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="New collection, such as Weeknights" aria-label="New collection name" />
        <Button type="submit" busy={busy} disabled={!name.trim()}>Create</Button>
      </form>
    </Sheet>
  );
}

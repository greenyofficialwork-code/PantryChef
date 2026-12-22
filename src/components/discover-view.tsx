"use client";
import { useT } from "@/components/i18n";
import { ChefHat, RefreshCw, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RecipeCardData } from "@/lib/data/types";
import { MEALS, MEAL_LABELS, TAGS, TAG_LABELS, type Meal, type RecipeData, type Tag } from "@/lib/domain/recipe";
import { postJson } from "@/lib/upload";
import { CardGrid, RecipeCard } from "./recipe-card";
import { Button, buttonClass, Chip, Empty, PageHeader } from "./ui";

const NONE: Filters = { meal: null, cuisine: null, country: null, fusion: null, tags: [] };
/** Shown as buttons. Every other cuisine is in the list beside them. */
const COMMON = ["Filipino", "Korean", "Japanese", "Chinese", "Indian", "Thai", "Italian", "French", "Mexican", "Lebanese", "Nigerian", "American"];
const LOADING = ["Looking through your pantry", "Matching flavours that work together", "Checking amounts and expiry dates", "Writing out the steps", "Tasting for salt, metaphorically"];
interface Filters { meal: Meal | null; cuisine: string | null; country: string | null; fusion: string | null; tags: Tag[] }
const fits = (r: RecipeData, f: Filters) => (!f.meal || r.meal_types.includes(f.meal)) && (!f.cuisine || r.cuisine === f.cuisine) && (!f.country || r.country_code === f.country) && f.tags.every((t) => r.tags.includes(t));

export function DiscoverView({ cookbook, recent, aiReady, stocked, autoStart, request: initialRequest, cuisines, countries, favourites, country }: { country: string | null; cuisines: string[]; countries: { code: string; name: string }[]; favourites: string[]; cookbook: RecipeCardData[]; recent: RecipeCardData[]; aiReady: boolean; stocked: number; autoStart: boolean; request: string }) {
  const t = useT();
  const [filters, setFilters] = useState<Filters>({ ...NONE, country });
  const [request, setRequest] = useState(initialRequest);
  const [results, setResults] = useState<RecipeCardData[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const resultsRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const generate = useCallback(async (f: Filters, ask: string, exclude: string[]) => {
    setBusy(true);
    setError(null);
    setTick(0);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      const { recipes } = await postJson<{ recipes: RecipeCardData[] }>("/api/recipes/generate", { ...f, request: ask, exclude });
      setResults(recipes);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
    setBusy(false);
  }, []);

  useEffect(() => {
    if (!autoStart || started.current || !aiReady) return;
    started.current = true;
    // Drop ?go=1 so refreshing or coming back doesn't generate again.
    window.history.replaceState(null, "", "/discover");
    const t = setTimeout(() => void generate(NONE, initialRequest, []), 0);
    return () => { clearTimeout(t); };
  }, [autoStart, aiReady, generate, initialRequest]);
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setTick((n) => n + 1), 4000);
    return () => clearInterval(t);
  }, [busy]);

  const book = useMemo(() => cookbook.filter((c) => fits(c.data, filters)), [cookbook, filters]);
  const active = Number(!!filters.meal) + Number(!!filters.cuisine) + Number(!!filters.country) + Number(!!filters.fusion) + filters.tags.length;
  const [shown, setShown] = useState(12);
  const chips = [...new Set([...favourites, ...COMMON])].filter((c) => cuisines.includes(c)).slice(0, 12);
  const go = () => void generate(filters, request, (results ?? []).map((r) => r.data.title));
  const row = "no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0";

  return (
    <>
      <PageHeader title={t("Discover Recipes")} />
      <section className="card space-y-4 p-5 sm:p-7">
        <label className="block"><span className="mb-1.5 block font-semibold">{t("Craving anything in particular?")}</span>
          <input className="field" value={request} maxLength={300} onChange={(e) => setRequest(e.target.value)} onKeyDown={(e) => e.key === "Enter" && aiReady && !busy && go()} placeholder={t("Something soupy, or a way to use up potatoes (optional)")} />
        </label>
        <div className="space-y-2.5" role="group" aria-label={t("Filters")}>
          <div className={row}>{MEALS.map((m) => <Chip key={m} active={filters.meal === m} onClick={() => setFilters((f) => ({ ...f, meal: f.meal === m ? null : m }))}>{t(MEAL_LABELS[m])}</Chip>)}</div>
          <div className={row}>{chips.map((c) => <Chip key={c} active={filters.cuisine === c} onClick={() => setFilters((f) => ({ ...f, cuisine: f.cuisine === c ? null : c }))}>{c}</Chip>)}</div>
          <div className="grid gap-2 sm:grid-cols-3">
            <select className="field" aria-label={t("Country")} value={filters.country ?? ""} onChange={(e) => setFilters((f) => ({ ...f, country: e.target.value || null }))}><option value="">{t("Any country")}</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
            <select className="field" aria-label={t("Cuisine")} value={filters.cuisine ?? ""} onChange={(e) => setFilters((f) => ({ ...f, cuisine: e.target.value || null, fusion: e.target.value ? f.fusion : null }))}><option value="">{t("Any cuisine")}</option>{cuisines.map((c) => <option key={c}>{c}</option>)}</select>
            {filters.cuisine && <select className="field" aria-label={t("Blend with")} value={filters.fusion ?? ""} onChange={(e) => setFilters((f) => ({ ...f, fusion: e.target.value || null }))}><option value="">{t("No fusion")}</option>{cuisines.filter((c) => c !== filters.cuisine).map((c) => <option key={c} value={c}>{t("Blend with {name}", { name: c })}</option>)}</select>}
          </div>
          <div className={row}>{TAGS.map((g) => <Chip key={g} active={filters.tags.includes(g)} onClick={() => setFilters((f) => ({ ...f, tags: f.tags.includes(g) ? f.tags.filter((x) => x !== g) : [...f.tags, g] }))}>{t(TAG_LABELS[g])}</Chip>)}</div>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button size="lg" onClick={go} busy={busy} disabled={!aiReady}>{!busy && <ChefHat size={22} />}{t("What Can I Cook Today?")}</Button>
          {active > 0 && <Button variant="ghost" size="sm" onClick={() => setFilters(NONE)}><SlidersHorizontal size={16} />{t("Clear filters")}</Button>}
        </div>
        {!aiReady && <p className="text-soft">{t("New recipes need the AI connection, which isn't set up yet. The cookbook below is already matched to your pantry.")}</p>}
        {aiReady && !stocked && <p className="text-soft">{t("Your pantry is empty, so ideas will need a shopping trip. Add a few ingredients for better matches.")}</p>}
      </section>

      <div ref={resultsRef} className="scroll-mt-6" aria-live="polite" aria-busy={busy}>
        {error && <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) bg-blush p-5"><p>{t(error)}</p><Button size="sm" variant="outline" onClick={go}><RefreshCw size={16} />{t("Try again")}</Button></div>}
        {busy && (
          <section className="mt-8">
            <p role="status" className="mb-4 font-display text-2xl">{t(LOADING[Math.min(tick, LOADING.length - 1)])}…</p>
            <CardGrid>{[0, 1, 2].map((i) => <div key={i} className="card animate-pulse overflow-hidden"><div className="aspect-3/2 bg-sand" /><div className="space-y-3 p-5"><div className="h-5 w-1/3 rounded bg-sand" /><div className="h-6 w-3/4 rounded bg-sand" /><div className="h-4 w-full rounded bg-sand/70" /></div></div>)}</CardGrid>
          </section>
        )}
        {results && !busy && (
          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{t("Made for your kitchen")}</h2><Button variant="secondary" size="sm" onClick={go}><RefreshCw size={16} />{t("Show me different ideas")}</Button></div>
            <CardGrid>{results.map((r) => <RecipeCard key={r.id} card={r} />)}</CardGrid>
          </section>
        )}
      </div>

      {!results && !busy && recent.length > 0 && <section className="mt-10"><h2 className="mb-4 text-2xl">{t("Your recent ideas")}</h2><CardGrid>{recent.map((r) => <RecipeCard key={r.id} card={r} />)}</CardGrid></section>}
      <section className="mt-10">
        <h2 className="text-2xl">{t("From the recipe library")}</h2>
        <p className="mb-4 mt-1 text-soft">{t("Home cooking from around the world, best matches for your pantry first.")}</p>
        {book.length ? <><CardGrid>{book.slice(0, shown).map((r) => <RecipeCard key={r.slug} card={r} />)}</CardGrid><div className="mt-6 flex flex-wrap justify-center gap-3">{book.length > shown && <Button variant="secondary" onClick={() => setShown((n) => n + 12)}>{t("Show more")}</Button>}<Link href="/explore/search" className={buttonClass("ghost")}>{t("Search every recipe")}</Link></div></> : <Empty title={t("No cookbook recipe fits all of that")}>{aiReady ? t("Remove a filter, or ask for something new above.") : t("Remove a filter.")}</Empty>}
      </section>
    </>
  );
}

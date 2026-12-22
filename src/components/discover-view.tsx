"use client";
import { ChefHat, RefreshCw, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RecipeCardData } from "@/lib/data/types";
import { CUISINES, MEALS, MEAL_LABELS, TAGS, TAG_LABELS, type Cuisine, type Meal, type RecipeData, type Tag } from "@/lib/domain/recipe";
import { postJson } from "@/lib/upload";
import { CardGrid, RecipeCard } from "./recipe-card";
import { Button, Chip, Empty, PageHeader } from "./ui";

const LOADING = ["Looking through your pantry", "Matching flavours that work together", "Checking amounts and expiry dates", "Writing out the steps", "Tasting for salt, metaphorically"];
interface Filters { meal: Meal | null; cuisine: Cuisine | null; tags: Tag[] }
const fits = (r: RecipeData, f: Filters) => (!f.meal || r.meal_types.includes(f.meal)) && (!f.cuisine || r.cuisine === f.cuisine) && f.tags.every((t) => r.tags.includes(t));

export function DiscoverView({ cookbook, recent, aiReady, stocked, autoStart, request: initialRequest }: { cookbook: RecipeCardData[]; recent: RecipeCardData[]; aiReady: boolean; stocked: number; autoStart: boolean; request: string }) {
  const [filters, setFilters] = useState<Filters>({ meal: null, cuisine: null, tags: [] });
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
    const t = setTimeout(() => void generate({ meal: null, cuisine: null, tags: [] }, initialRequest, []), 0);
    return () => { clearTimeout(t); };
  }, [autoStart, aiReady, generate, initialRequest]);
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setTick((n) => n + 1), 4000);
    return () => clearInterval(t);
  }, [busy]);

  const book = useMemo(() => cookbook.filter((c) => fits(c.data, filters)), [cookbook, filters]);
  const active = Number(!!filters.meal) + Number(!!filters.cuisine) + filters.tags.length;
  const go = () => void generate(filters, request, (results ?? []).map((r) => r.data.title));
  const row = "no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0";

  return (
    <>
      <PageHeader title="Discover Recipes" />
      <section className="card space-y-4 p-5 sm:p-7">
        <label className="block"><span className="mb-1.5 block font-semibold">Craving anything in particular?</span>
          <input className="field" value={request} maxLength={300} onChange={(e) => setRequest(e.target.value)} onKeyDown={(e) => e.key === "Enter" && aiReady && !busy && go()} placeholder="Something soupy, or a way to use up potatoes (optional)" />
        </label>
        <div className="space-y-2.5" role="group" aria-label="Filters">
          <div className={row}>{MEALS.map((m) => <Chip key={m} active={filters.meal === m} onClick={() => setFilters((f) => ({ ...f, meal: f.meal === m ? null : m }))}>{MEAL_LABELS[m]}</Chip>)}</div>
          <div className={row}>{CUISINES.map((c) => <Chip key={c} active={filters.cuisine === c} onClick={() => setFilters((f) => ({ ...f, cuisine: f.cuisine === c ? null : c }))}>{c}</Chip>)}</div>
          <div className={row}>{TAGS.map((t) => <Chip key={t} active={filters.tags.includes(t)} onClick={() => setFilters((f) => ({ ...f, tags: f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t] }))}>{TAG_LABELS[t]}</Chip>)}</div>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button size="lg" onClick={go} busy={busy} disabled={!aiReady}>{!busy && <ChefHat size={22} />}What Can I Cook Today?</Button>
          {active > 0 && <Button variant="ghost" size="sm" onClick={() => setFilters({ meal: null, cuisine: null, tags: [] })}><SlidersHorizontal size={16} />Clear {active} filter{active > 1 ? "s" : ""}</Button>}
        </div>
        {!aiReady && <p className="text-soft">New recipes need the AI connection, which isn&apos;t set up yet. The cookbook below is already matched to your pantry.</p>}
        {aiReady && !stocked && <p className="text-soft">Your pantry is empty, so ideas will need a shopping trip. Add a few ingredients for better matches.</p>}
      </section>

      <div ref={resultsRef} className="scroll-mt-6" aria-live="polite" aria-busy={busy}>
        {error && <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) bg-blush p-5"><p>{error}</p><Button size="sm" variant="outline" onClick={go}><RefreshCw size={16} />Try again</Button></div>}
        {busy && (
          <section className="mt-8">
            <p role="status" className="mb-4 font-display text-2xl">{LOADING[Math.min(tick, LOADING.length - 1)]}…</p>
            <CardGrid>{[0, 1, 2].map((i) => <div key={i} className="card animate-pulse overflow-hidden"><div className="aspect-3/2 bg-sand" /><div className="space-y-3 p-5"><div className="h-5 w-1/3 rounded bg-sand" /><div className="h-6 w-3/4 rounded bg-sand" /><div className="h-4 w-full rounded bg-sand/70" /></div></div>)}</CardGrid>
          </section>
        )}
        {results && !busy && (
          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">Made for your kitchen</h2><Button variant="secondary" size="sm" onClick={go}><RefreshCw size={16} />Show me different ideas</Button></div>
            <CardGrid>{results.map((r) => <RecipeCard key={r.id} card={r} withPhoto />)}</CardGrid>
          </section>
        )}
      </div>

      {!results && !busy && recent.length > 0 && <section className="mt-10"><h2 className="mb-4 text-2xl">Your recent ideas</h2><CardGrid>{recent.map((r) => <RecipeCard key={r.id} card={r} />)}</CardGrid></section>}
      <section className="mt-10">
        <h2 className="text-2xl">From the PantryChef cookbook</h2>
        <p className="mb-4 mt-1 text-soft">Home-cooking classics, best matches for your pantry first.</p>
        {book.length ? <CardGrid>{book.map((r) => <RecipeCard key={r.slug} card={r} />)}</CardGrid> : <Empty title="No cookbook recipe fits all of that">Remove a filter{aiReady ? ", or ask for something new above" : ""}.</Empty>}
      </section>
    </>
  );
}

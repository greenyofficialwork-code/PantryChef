"use client";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { createCollection, deleteCollection } from "@/app/actions/recipes";
import type { Collection, CookingSession, RecipeCardData } from "@/lib/data/types";
import { CardGrid, RecipeCard } from "./recipe-card";
import { useToast } from "./toast";
import { Button, buttonClass, cx, Empty, PageHeader } from "./ui";

export const TABS = { favorites: "Favorites", collections: "Collections", history: "Cooking history", viewed: "Recently viewed", generated: "Generated" };
export type Tab = keyof typeof TABS;

export function LibraryView({ tab, cards, collections, sessions }: { tab: Tab; cards: RecipeCardData[]; collections: Collection[]; sessions: CookingSession[] }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, start] = useTransition();
  const discover = <Link href="/discover" className={buttonClass()}>Discover recipes</Link>;
  const empty = {
    favorites: <Empty title="No favorites yet" action={discover}>Tap the heart on any recipe to keep it here.</Empty>,
    viewed: <Empty title="Nothing viewed yet" action={discover}>Recipes you open will show up here.</Empty>,
    generated: <Empty title="No generated recipes yet" action={discover}>Ask what you can cook today and every idea is saved here.</Empty>,
  };
  return (
    <>
      <PageHeader title="Favorites" />
      <nav aria-label="Your recipes" className="no-scrollbar -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {(Object.keys(TABS) as Tab[]).map((t) => <Link key={t} href={`/favorites?tab=${t}`} aria-current={t === tab ? "page" : undefined} className={cx("-mb-px flex min-h-12 shrink-0 items-center border-b-2 px-3 font-semibold", t === tab ? "border-leaf text-leaf-deep" : "border-transparent text-soft hover:text-ink")}>{TABS[t]}</Link>)}
      </nav>
      {tab === "history" ? (
        sessions.length ? (
          <ul className="card divide-y divide-line">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <div><p className="font-semibold">{s.recipe_id ? <Link className="hover:underline" href={`/recipes/${s.recipe_id}`}>{s.recipe_title}</Link> : s.recipe_title}</p><p className="text-sm text-soft">{s.servings} servings, <time dateTime={s.started_at} suppressHydrationWarning>{new Date(s.completed_at ?? s.started_at).toLocaleDateString(undefined, { dateStyle: "medium" })}</time></p></div>
                {s.status === "completed" ? <span className="text-sm font-semibold text-leaf">Completed</span> : s.recipe_id && <Link href={`/cook/${s.recipe_id}`} className={buttonClass("secondary", "sm")}>Continue</Link>}
              </li>
            ))}
          </ul>
        ) : <Empty title="You haven't cooked anything yet" action={discover}>Finish a recipe in cooking mode and it&apos;s recorded here.</Empty>
      ) : tab === "collections" ? (
        <div className="space-y-10">
          <form className="flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await createCollection(name); if (r.ok) setName(""); else toast(r.error, "error"); }); }}>
            <input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="New collection" aria-label="New collection name" /><Button type="submit" busy={busy} disabled={!name.trim()}>Create</Button>
          </form>
          {!collections.length && <Empty title="No collections yet">Group recipes however you cook: weeknights, for the kids, fiesta food.</Empty>}
          {collections.map((c) => {
            const list = cards.filter((x) => x.id && c.recipeIds.includes(x.id));
            return (
              <section key={c.id}>
                <div className="mb-4 flex items-center justify-between"><h2 className="text-2xl">{c.name}</h2><Button variant="ghost" size="sm" disabled={busy} aria-label={`Delete collection ${c.name}`} onClick={() => start(async () => { const r = await deleteCollection(c.id); toast(r.ok ? "Collection deleted. Your recipes are still saved." : r.error, r.ok ? "ok" : "error"); })}><Trash2 size={16} />Delete</Button></div>
                {list.length ? <CardGrid>{list.map((x) => <RecipeCard key={x.id} card={x} />)}</CardGrid> : <p className="text-soft">Empty for now. Open a recipe and tap the folder to add it.</p>}
              </section>
            );
          })}
        </div>
      ) : cards.length ? <CardGrid>{cards.map((c) => <RecipeCard key={c.id} card={c} />)}</CardGrid> : empty[tab]}
    </>
  );
}

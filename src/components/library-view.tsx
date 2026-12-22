"use client";
import { useLang, useT } from "@/components/i18n";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { createCollection, deleteCollection } from "@/app/actions/recipes";
import { localeTag } from "@/lib/i18n/languages";
import type { Collection, CookingSession, RecipeCardData } from "@/lib/data/types";
import { CardGrid, RecipeCard } from "./recipe-card";
import { useToast } from "./toast";
import { Button, buttonClass, cx, Empty, PageHeader } from "./ui";

export const TABS = { favorites: "Favorites", collections: "Collections", history: "Cooking history", viewed: "Recently viewed", generated: "Generated" };
export type Tab = keyof typeof TABS;

export function LibraryView({ tab, cards, collections, sessions }: { tab: Tab; cards: RecipeCardData[]; collections: Collection[]; sessions: CookingSession[] }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, start] = useTransition();
  const discover = <Link href="/discover" className={buttonClass()}>{t("Discover recipes")}</Link>;
  const empty = {
    favorites: <Empty title={t("No favorites yet")} action={discover}>{t("Tap the heart on any recipe to keep it here.")}</Empty>,
    viewed: <Empty title={t("Nothing viewed yet")} action={discover}>{t("Recipes you open will show up here.")}</Empty>,
    generated: <Empty title={t("No generated recipes yet")} action={discover}>{t("Ask what you can cook today and every idea is saved here.")}</Empty>,
  };
  return (
    <>
      <PageHeader title={t("Favorites")} />
      <nav aria-label={t("Your recipes")} className="no-scrollbar -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {(Object.keys(TABS) as Tab[]).map((k) => <Link key={k} href={`/favorites?tab=${k}`} aria-current={k === tab ? "page" : undefined} className={cx("-mb-px flex min-h-12 shrink-0 items-center border-b-2 px-3 font-semibold", k === tab ? "border-leaf text-leaf-deep" : "border-transparent text-soft hover:text-ink")}>{t(TABS[k])}</Link>)}
      </nav>
      {tab === "history" ? (
        sessions.length ? (
          <ul className="card divide-y divide-line">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <div><p className="font-semibold">{s.recipe_id ? <Link className="hover:underline" href={`/recipes/${s.recipe_id}`}>{s.recipe_title}</Link> : s.recipe_title}</p><p className="text-sm text-soft">{t("{n} servings", { n: s.servings })}, <time dateTime={s.started_at} suppressHydrationWarning>{new Date(s.completed_at ?? s.started_at).toLocaleDateString(localeTag(lang), { dateStyle: "medium" })}</time></p></div>
                {s.status === "completed" ? <span className="text-sm font-semibold text-leaf">{t("Completed")}</span> : s.recipe_id && <Link href={`/cook/${s.recipe_id}`} className={buttonClass("secondary", "sm")}>{t("Continue")}</Link>}
              </li>
            ))}
          </ul>
        ) : <Empty title={t("You haven't cooked anything yet")} action={discover}>{t("Finish a recipe in cooking mode and it's recorded here.")}</Empty>
      ) : tab === "collections" ? (
        <div className="space-y-10">
          <form className="flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await createCollection(name); if (r.ok) setName(""); else toast(r.error, "error"); }); }}>
            <input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={t("New collection")} aria-label={t("New collection name")} /><Button type="submit" busy={busy} disabled={!name.trim()}>{t("Create")}</Button>
          </form>
          {!collections.length && <Empty title={t("No collections yet")}>{t("Group recipes however you cook: weeknights, for the kids, fiesta food.")}</Empty>}
          {collections.map((c) => {
            const list = cards.filter((x) => x.id && c.recipeIds.includes(x.id));
            return (
              <section key={c.id}>
                <div className="mb-4 flex items-center justify-between"><h2 className="text-2xl">{c.name}</h2><Button variant="ghost" size="sm" disabled={busy} aria-label={t("Delete collection {name}", { name: c.name })} onClick={() => start(async () => { const r = await deleteCollection(c.id); toast(r.ok ? t("Collection deleted. Your recipes are still saved.") : r.error, r.ok ? "ok" : "error"); })}><Trash2 size={16} />{t("Delete")}</Button></div>
                {list.length ? <CardGrid>{list.map((x) => <RecipeCard key={x.id} card={x} />)}</CardGrid> : <p className="text-soft">{t("Empty for now. Open a recipe and tap the folder to add it.")}</p>}
              </section>
            );
          })}
        </div>
      ) : cards.length ? <CardGrid>{cards.map((c) => <RecipeCard key={c.id} card={c} />)}</CardGrid> : empty[tab]}
    </>
  );
}

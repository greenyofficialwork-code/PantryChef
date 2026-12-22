import Link from "next/link";
import { LibraryFilterForm } from "@/components/library-filters";
import { CardGrid, RecipeCard } from "@/components/recipe-card";
import { SearchBox } from "@/components/search-box";
import { buttonClass } from "@/components/button-class";
import { Empty, PageHeader } from "@/components/ui";
import { libraryCards } from "@/lib/data/queries";
import { getCountries, getCuisines, getRegions, type LibraryFilters, PAGE_SIZE, searchLibrary } from "@/lib/data/world";
import { byName } from "@/lib/i18n/countries";
import { getLang, getT } from "@/lib/i18n/server";

export const metadata = { title: "Search recipes" };
const KEYS = ["region", "country", "cuisine", "technique", "level", "diet", "meal", "kind"] as const;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const one = (k: string) => { const v = raw[k]; return typeof v === "string" && v ? v.slice(0, 100) : undefined; };
  const filters: LibraryFilters = { q: one("q"), ...Object.fromEntries(KEYS.map((k) => [k, one(k)])) };
  const page = Math.min(200, Math.max(0, Math.floor(Number(one("page")) || 0)));
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const [{ rows, total }, countries, cuisines, regions] = await Promise.all([searchLibrary(filters, lang, page), getCountries(), getCuisines(), getRegions()]);
  const cards = await libraryCards(rows);
  const kept = Object.fromEntries(KEYS.flatMap((k) => (filters[k] ? [[k, filters[k]!]] : [])));
  const to = (p: number) => `/explore/search?${new URLSearchParams({ ...(filters.q ? { q: filters.q } : {}), ...kept, page: String(p) })}`;
  return (
    <>
      <PageHeader title={t("Search recipes")} />
      <SearchBox key={filters.q} initial={filters.q} hidden={kept} />
      <LibraryFilterForm filters={filters} regions={regions} countries={byName(countries.filter((c) => c.recipes), lang)} cuisines={cuisines.map((c) => c.name)} />
      <p className="my-5 text-soft" role="status">{total === 1 ? t("1 recipe") : t("{n} recipes", { n: total })}</p>
      {cards.length ? <CardGrid>{cards.map((c) => <RecipeCard key={c.slug} card={c} />)}</CardGrid> : <Empty title={t("Nothing matches")} action={<Link href="/discover" className={buttonClass()}>{t("Ask for a new recipe")}</Link>}>{t("Try another word, or clear the filters.")}</Empty>}
      {total > PAGE_SIZE && <nav aria-label={t("Pages")} className="mt-8 flex justify-center gap-3">{page > 0 && <Link className={buttonClass("secondary")} href={to(page - 1)}>{t("Previous")}</Link>}{(page + 1) * PAGE_SIZE < total && <Link className={buttonClass("secondary")} href={to(page + 1)}>{t("Next")}</Link>}</nav>}
    </>
  );
}

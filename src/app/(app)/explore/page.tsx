import Link from "next/link";
import { CountryBrowser } from "@/components/country-browser";
import { CardGrid, RecipeCard } from "@/components/recipe-card";
import { SearchBox } from "@/components/search-box";
import { PageHeader } from "@/components/ui";
import { BookCard } from "@/components/world-cards";
import { getProfile, libraryCards } from "@/lib/data/queries";
import { getCookbooks, getCountries, getCuisines, getNewest, getRegions, getTrending } from "@/lib/data/world";
import { TECHNIQUE_LABELS } from "@/lib/domain/recipe";
import { byName } from "@/lib/i18n/countries";
import { getLang, getT } from "@/lib/i18n/server";

export const metadata = { title: "Explore the World" };
export default async function Page() {
  const [t, lang, countries, regions, cuisines, books, newest, trending, profile] = await Promise.all([getT(), getLang(), getCountries(), getRegions(), getCuisines(), getCookbooks(), getNewest(3), getTrending(3), getProfile()]);
  const [fresh, popular] = await Promise.all([libraryCards(newest), libraryCards(trending)]);
  const detail = new Map(countries.map((c) => [c.code, c]));
  const list = byName(countries, lang).map((c) => ({ ...c, english: detail.get(c.code)!.name, region: detail.get(c.code)!.region_code, recipes: detail.get(c.code)!.recipes }));
  const cooked = cuisines.filter((c) => c.country_code && detail.get(c.country_code)?.recipes);
  const day = Math.floor(new Date().getTime() / 86_400_000);
  const shown = Array.from({ length: Math.min(6, cooked.length) }, (_, i) => cooked[(day * 6 + i) % cooked.length]);
  const h = "mb-4 text-3xl";
  return (
    <div className="space-y-12">
      <div>
        <PageHeader title={t("Explore the World")} />
        <p className="-mt-3 mb-5 max-w-2xl text-lg text-soft">{t("Home cooking from {n} countries so far, and growing.", { n: countries.filter((c) => c.recipes).length })}</p>
        <SearchBox />
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[15px]">{Object.entries(TECHNIQUE_LABELS).map(([k, l]) => <Link key={k} href={`/explore/search?technique=${k}`} className="py-1 font-semibold text-leaf underline-offset-4 hover:underline">{t(l)}</Link>)}</div>
      </div>
      <section><h2 className={h}>{t("Pick a country")}</h2><CountryBrowser countries={list} regions={regions} home={profile.country} /></section>
      {popular.length > 0 && <section><h2 className={h}>{t("Popular this fortnight")}</h2><CardGrid>{popular.map((c) => <RecipeCard key={c.slug} card={c} />)}</CardGrid></section>}
      <section>
        <h2 className={h}>{t("Cuisines to try today")}</h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{shown.map((c) => <li key={c.name}><Link href={`/explore/${c.country_code}`} className="card block h-full p-5 hover:shadow-lift"><strong className="font-display text-2xl font-normal">{c.name}</strong><span className="mt-1.5 block text-[15px] text-soft">{c.description}</span></Link></li>)}</ul>
      </section>
      <section>
        <div className="flex items-baseline justify-between"><h2 className={h}>{t("Global cookbooks")}</h2><Link href="/cookbooks" className="py-1 font-semibold text-leaf">{t("See all")}</Link></div>
        <div className="grid gap-4 md:grid-cols-2">{books.slice(0, 4).map((b) => <BookCard key={b.slug} book={b} t={t} />)}</div>
      </section>
      <section><h2 className={h}>{t("Recently added")}</h2><CardGrid>{fresh.map((c) => <RecipeCard key={c.slug} card={c} />)}</CardGrid></section>
      <section className="card flex flex-wrap items-center justify-between gap-4 p-6"><div className="max-w-xl"><h2 className="text-2xl">{t("Is your home dish missing?")}</h2><p className="mt-1 text-soft">{t("Share it. A person checks every recipe before it's published, and you're credited.")}</p></div><Link href="/contribute" className="inline-flex min-h-12 items-center rounded-full bg-leaf px-6 font-semibold text-white hover:bg-leaf-deep">{t("Share a recipe")}</Link></section>
    </div>
  );
}

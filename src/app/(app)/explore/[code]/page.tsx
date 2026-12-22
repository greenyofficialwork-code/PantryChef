import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardGrid, RecipeCard } from "@/components/recipe-card";
import { buttonClass } from "@/components/button-class";
import { Empty, PageHeader } from "@/components/ui";
import { isAiConfigured } from "@/lib/ai";
import { libraryCards } from "@/lib/data/queries";
import { getCookbooks, getCountry, searchLibrary } from "@/lib/data/world";
import { ALLERGENS, localName } from "@/lib/domain/catalog";
import { getLang, getT } from "@/lib/i18n/server";
import { localeTag } from "@/lib/i18n/languages";

type Props = { params: Promise<{ code: string }> };
const nameOf = async (code: string) => new Intl.DisplayNames(localeTag(await getLang()), { type: "region" }).of(code) ?? code;
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: /^[A-Z]{2}$/.test(code) ? await nameOf(code) : "Country" };
}

export default async function Page({ params }: Props) {
  const { code } = await params;
  const found = await getCountry(code);
  if (!found) notFound();
  const [t, lang, name, { rows, total }, books] = await Promise.all([getT(), getLang(), nameOf(code), searchLibrary({ country: code }, "en"), getCookbooks()]);
  const cards = await libraryCards(rows);
  const { cuisines, regions, ingredients, notes, country } = found;
  const related = books.filter((b) => b.country_code === code || b.region_code === country.region_code);
  const ask = `/discover?q=${encodeURIComponent(`A home dish from ${country.name}`)}&country=${code}`;
  const h = "mb-4 text-3xl";
  return (
    <div className="space-y-11">
      <div>
        <Link href="/explore" className="inline-block py-1 font-semibold text-leaf">{t("Explore the World")}</Link>
        <PageHeader title={name} />
        <div className="-mt-2 max-w-3xl space-y-3 text-lg">
          {cuisines.map((c) => <p key={c.name}>{c.description}</p>)}
          {notes && <p>{notes}</p>}
          {!cuisines.length && !notes && <p className="text-soft">{t("We haven't written about the food here yet.")}</p>}
        </div>
        {regions.length > 0 && <p className="mt-4 text-soft">{t("Regional and local traditions: {names}.", { names: new Intl.ListFormat(localeTag(lang)).format(regions) })}</p>}
      </div>
      <section>
        <h2 className={h}>{t("Recipes")}</h2>
        {cards.length ? <><CardGrid>{cards.map((c) => <RecipeCard key={c.slug} card={c} />)}</CardGrid>{total > cards.length && <Link href={`/explore/search?country=${code}`} className={buttonClass("ghost", "md", "mt-5")}>{t("See all")}</Link>}</> : (
          <Empty title={t("No recipes from {name} yet", { name })} action={<div className="flex flex-wrap justify-center gap-2"><Link href={`/contribute?country=${code}`} className={buttonClass()}>{t("Share a recipe")}</Link>{isAiConfigured() && <Link href={ask} className={buttonClass("secondary")}>{t("Ask the AI for ideas")}</Link>}</div>}>{t("If you cook food from here, you could add the first one.")}</Empty>
        )}
        {cards.length > 0 && isAiConfigured() && <p className="mt-5"><Link href={ask} className="font-semibold text-leaf">{t("Ask the AI for more ideas from {name}", { name })}</Link></p>}
      </section>
      {ingredients.length > 0 && (
        <section>
          <h2 className={h}>{t("Ingredients worth knowing")}</h2>
          <ul className="grid gap-4 sm:grid-cols-2">{ingredients.map((i) => (
            <li key={i.key} className="card p-5"><h3 className="text-xl">{localName(i.name, lang)}{localName(i.name, lang) !== i.name && <span className="text-base text-soft"> ({i.name})</span>}</h3>
              {i.description && <p className="mt-1">{i.description}</p>}
              <dl className="mt-2 space-y-1 text-[15px] text-soft">{i.substitutes && <div><dt className="inline font-semibold">{t("Instead:")}</dt> <dd className="inline">{i.substitutes}</dd></div>}{i.storage && <div><dt className="inline font-semibold">{t("Storage:")}</dt> <dd className="inline">{i.storage}</dd></div>}{i.traits.some((x) => x in ALLERGENS) && <div className="text-honey-ink"><dt className="inline font-semibold">{t("Allergens:")}</dt> <dd className="inline">{i.traits.filter((x) => x in ALLERGENS).map((x) => t(ALLERGENS[x as keyof typeof ALLERGENS])).join(", ")}</dd></div>}</dl></li>
          ))}</ul>
        </section>
      )}
      {related.length > 0 && <section><h2 className={h}>{t("Cookbooks")}</h2><ul className="space-y-1">{related.map((b) => <li key={b.slug}><Link className="inline-block py-1.5 text-lg font-semibold text-leaf underline-offset-4 hover:underline" href={`/cookbooks/${b.slug}`}>{b.title}</Link></li>)}</ul></section>}
    </div>
  );
}

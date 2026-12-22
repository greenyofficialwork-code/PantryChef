import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookArt } from "@/components/book-art";
import { CardGrid, RecipeCard } from "@/components/recipe-card";
import { libraryCards } from "@/lib/data/queries";
import { getCookbook } from "@/lib/data/world";
import { KINDS, type Kind } from "@/lib/domain/library";
import { localeTag } from "@/lib/i18n/languages";
import { getLang, getT } from "@/lib/i18n/server";

type Props = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await getCookbook((await params).slug))?.book.title ?? "Cookbook" });

export default async function Page({ params }: Props) {
  const found = await getCookbook((await params).slug);
  if (!found) notFound();
  const { book, rows } = found;
  const [t, lang, cards] = await Promise.all([getT(), getLang(), libraryCards(rows)]);
  const names = new Intl.DisplayNames(localeTag(lang), { type: "region" });
  const countries = [...new Set(rows.flatMap((r) => (r.country_code ? [r.country_code] : [])))];
  const kinds = Object.entries(Object.groupBy(rows, (r) => r.kind)) as [Kind, unknown[]][];
  return (
    <>
      <Link href="/cookbooks" className="inline-block py-1 font-semibold text-leaf">{t("Global cookbooks")}</Link>
      <header className="mb-10 mt-3 flex flex-wrap items-start gap-7">
        <BookArt seed={book.slug} className="h-48 w-36 shrink-0" />
        <div className="min-w-64 max-w-2xl flex-1"><h1 className="text-4xl">{book.title}</h1><p className="mt-3 text-lg">{book.description}</p>{book.background && <p className="mt-3 text-soft">{book.background}</p>}
          <p className="mt-4 text-[15px] text-soft">{countries.map((c) => names.of(c)).join(", ")}</p>
          <p className="mt-1 text-[15px] text-soft">{kinds.map(([k, list]) => `${t(KINDS[k].label)}: ${list.length}`).join(", ")}</p></div>
      </header>
      <CardGrid>{cards.map((c) => <RecipeCard key={c.slug} card={c} />)}</CardGrid>
    </>
  );
}

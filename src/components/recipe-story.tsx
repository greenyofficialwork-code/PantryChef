"use client";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import type { LibraryRow, LibrarySource } from "@/lib/data/types";
import { KINDS } from "@/lib/domain/library";
import type { RecipeData } from "@/lib/domain/recipe";
import type { RecipeTranslation } from "@/lib/domain/translation";
import { useCountryName, useT } from "./i18n";

export type LibraryInfo = { row: LibraryRow; sources: LibrarySource[]; translation: RecipeTranslation | null } | null;

/** Where a recipe comes from and how sure we are about it. */
export function RecipeStory({ recipe, info }: { recipe: RecipeData; info: LibraryInfo }) {
  const t = useT();
  const country = useCountryName();
  const kind = info ? KINDS[info.row.kind] : KINDS.ai;
  const code = info?.row.country_code ?? recipe.country_code;
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-2xl">{t("About this recipe")}</h2>
      <p className="mt-3"><strong className="font-semibold">{t(kind.label)}.</strong> <span className="text-soft">{t(kind.hint)}</span></p>
      {info?.row.culture && <p className="mt-3">{info.row.culture}</p>}
      <dl className="mt-4 space-y-1.5 text-[15px]">
        {code && <div className="flex gap-2"><dt className="text-soft">{t("Country")}</dt><dd><Link className="font-semibold text-leaf underline-offset-4 hover:underline" href={`/explore/${code}`}>{country(code)}</Link>{info?.row.country_region && `, ${info.row.country_region}`}</dd></div>}
        {info?.row.contributor_name && <div className="flex gap-2"><dt className="text-soft">{t("Shared by")}</dt><dd>{info.row.contributor_name}</dd></div>}
        {info?.row.image_credit && <div className="flex gap-2"><dt className="text-soft">{t("Photo")}</dt><dd>{info.row.image_credit}</dd></div>}
      </dl>
      {!!info?.sources.length && (
        <><h3 className="mt-4 font-sans text-sm font-semibold text-soft">{t("Sources")}</h3>
          <ul className="mt-1 space-y-1 text-[15px]">{info.sources.map((s, i) => <li key={i}>{s.url ? <a href={s.url} rel="noreferrer noopener" target="_blank" className="inline-flex items-center gap-1 font-semibold text-leaf underline-offset-4 hover:underline">{s.title}<ExternalLink size={14} /></a> : s.title} <span className="text-soft">({s.license})</span></li>)}</ul></>
      )}
    </section>
  );
}

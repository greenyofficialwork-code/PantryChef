"use client";
import Link from "next/link";
import { useState } from "react";
import { slug } from "@/lib/domain/catalog";
import { useT } from "./i18n";
import { Chip, cx } from "./ui";

interface Item { code: string; name: string; english: string; region: string; recipes: number }

export function CountryBrowser({ countries, regions, home }: { countries: Item[]; regions: { code: string; name: string }[]; home: string | null }) {
  const t = useT();
  const [region, setRegion] = useState(countries.find((c) => c.code === home)?.region ?? regions[0].code);
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const q = slug(find);
  const inView = q ? countries.filter((c) => slug(c.name).includes(q) || slug(c.english).includes(q)) : countries.filter((c) => c.region === region);
  // Countries with recipes come first, and the empty ones are said to be empty.
  const cooked = inView.filter((c) => c.recipes > 0);
  const empty = inView.filter((c) => !c.recipes);
  const item = (c: Item) => (
    <li key={c.code}><Link href={`/explore/${c.code}`} className={cx("flex min-h-13 items-center justify-between gap-3 rounded-xl px-4 py-2 transition-colors", c.recipes ? "bg-card font-semibold shadow-card hover:shadow-lift" : "text-soft hover:bg-sand/60")}>{c.name}{c.recipes > 0 && <span className="shrink-0 text-sm font-normal text-soft">{c.recipes === 1 ? t("1 recipe") : t("{n} recipes", { n: c.recipes })}</span>}</Link></li>
  );
  return (
    <div className="space-y-4">
      <input className="field max-w-md" value={find} onChange={(e) => setFind(e.target.value)} placeholder={t("Find a country")} aria-label={t("Find a country")} />
      {!q && <div role="group" aria-label={t("Regions of the world")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">{regions.map((r) => <Chip key={r.code} active={r.code === region} onClick={() => { setRegion(r.code); setAll(false); }}>{t(r.name)}</Chip>)}</div>}
      {cooked.length > 0 && <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{cooked.map(item)}</ul>}
      {empty.length > 0 && (q || all || !cooked.length
        ? <><p className="pt-1 text-sm text-soft">{t("No recipes here yet:")}</p><ul className="grid sm:grid-cols-2 xl:grid-cols-3">{empty.map(item)}</ul></>
        : <button type="button" className="min-h-11 font-semibold text-leaf" onClick={() => setAll(true)}>{t("Show {n} countries without recipes yet", { n: empty.length })}</button>)}
      {!inView.length && <p className="py-4 text-soft">{t("Nothing matches")}</p>}
    </div>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { LibraryFilters } from "@/lib/data/world";
import { KINDS } from "@/lib/domain/library";
import { LEVELS, MEAL_LABELS, TECHNIQUE_LABELS } from "@/lib/domain/recipe";
import { DIETS } from "@/lib/domain/safety";
import { useT } from "./i18n";
import { Button, Spinner } from "./ui";

export function LibraryFilterForm({ filters, regions, countries, cuisines }: { filters: LibraryFilters; regions: { code: string; name: string }[]; countries: { code: string; name: string }[]; cuisines: string[] }) {
  const t = useT();
  const router = useRouter();
  const [busy, start] = useTransition();
  const set = (patch: LibraryFilters) => {
    const next = Object.entries({ ...filters, ...patch }).filter(([, v]) => v) as [string, string][];
    start(() => router.push(`/explore/search?${new URLSearchParams(next)}`, { scroll: false }));
  };
  const labels = (o: Record<string, string>) => Object.entries(o).map(([k, l]) => [k, t(l)] as const);
  const fields: [keyof LibraryFilters, string, (readonly [string, string])[]][] = [
    ["region", "Any region", regions.map((r) => [r.code, t(r.name)])], ["country", "Any country", countries.map((c) => [c.code, c.name])], ["cuisine", "Any cuisine", cuisines.map((c) => [c, c])],
    ["technique", "Any method", labels(TECHNIQUE_LABELS)], ["level", "Any difficulty", labels(LEVELS)], ["diet", "Any diet", labels(DIETS)], ["meal", "Any meal", labels(MEAL_LABELS)],
    ["kind", "Any source", Object.entries(KINDS).map(([k, v]) => [k, t(v.label)])],
  ];
  const active = fields.some(([k]) => filters[k]);
  return (
    <div role="group" aria-label={t("Filters")} aria-busy={busy} className="mt-3 flex flex-wrap items-center gap-2">
      {fields.map(([k, any, options]) => <select key={k} aria-label={t(any)} className={`min-h-11 max-w-44 rounded-full border px-3 text-sm font-medium ${filters[k] ? "border-leaf bg-sage text-leaf-deep" : "border-line bg-card text-soft"}`} value={filters[k] ?? ""} onChange={(e) => set({ [k]: e.target.value || undefined })}><option value="">{t(any)}</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
      {active && <Button variant="ghost" size="sm" onClick={() => set(Object.fromEntries(fields.map(([k]) => [k, undefined])))}>{t("Clear filters")}</Button>}
      {busy && <Spinner />}
    </div>
  );
}

import Link from "next/link";
import { PageHeader } from "@/components/ui";
import type { LibraryRow } from "@/lib/data/types";
import { getCountries, getCuisines, getRegions } from "@/lib/data/world";
import { findDuplicates, KINDS, type Kind } from "@/lib/domain/library";
import { reviewNotes } from "@/lib/domain/submission";
import { MESSAGES } from "@/lib/i18n/messages";
import ALL_TEXTS from "@/lib/i18n/messages/en.json";
import { LANGUAGES } from "@/lib/i18n/languages";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Admin" };
export default async function Page() {
  const db = await supabaseServer();
  const [regions, countries, cuisines, { data }, pending, translated, messages] = await Promise.all([
    getRegions(), getCountries(), getCuisines(), db.from("library_recipes").select("id, slug, title, kind, status, country_code, cuisine, data, verified_at").order("title").limit(5000).returns<LibraryRow[]>(),
    db.from("recipe_submissions").select("id", { count: "exact", head: true }).eq("status", "pending"), db.from("library_recipe_translations").select("lang").limit(10_000).returns<{ lang: string }[]>(),
    Promise.all(LANGUAGES.map(async (l) => [l, l.code === "en" ? null : ((await MESSAGES[l.code]?.()) ?? {})] as const)),
  ]);
  const all = data ?? [];
  const live = all.filter((r) => r.status === "published");
  const pairs = all.flatMap((r, i) => findDuplicates(r, all.slice(i + 1)).map((d) => [r, d] as const)).slice(0, 30);
  const flagged = live.map((r) => [r, reviewNotes(r.data)] as const).filter(([, n]) => n.length);
  const unused = cuisines.filter((c) => !live.some((r) => r.cuisine === c.name));
  const recipe = (r: LibraryRow) => <Link className="font-semibold text-leaf hover:underline" href={`/admin/recipes/${r.id}`}>{r.title}</Link>;
  const facts: [string, number | string, string?][] = [["Published recipes", live.length], ["Verified against a source", live.filter((r) => r.verified_at).length], ["Drafts", all.filter((r) => r.status === "draft").length], ["Waiting for review", pending.count ?? 0, "/admin/submissions"], ["Countries with recipes", `${countries.filter((c) => c.recipes).length} of ${countries.length}`]];
  return (
    <div className="space-y-10">
      <PageHeader title="Library overview" />
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">{facts.map(([k, v, href]) => <div key={k} className="card p-5"><dd className="font-display text-3xl">{href ? <Link href={href}>{v}</Link> : v}</dd><dt className="text-soft">{k}</dt></div>)}</dl>
      <section><h2 className="mb-3 text-2xl">What recipes claim to be</h2><ul className="card divide-y divide-line px-5">{(Object.keys(KINDS) as Kind[]).map((k) => <li key={k} className="flex justify-between py-2.5"><span>{KINDS[k].label}</span><strong>{live.filter((r) => r.kind === k).length}</strong></li>)}</ul></section>
      <section><h2 className="mb-3 text-2xl">Missing coverage</h2>
        <ul className="card divide-y divide-line px-5">{regions.map((r) => { const here = countries.filter((c) => c.region_code === r.code); const none = here.filter((c) => !c.recipes); return <li key={r.code} className="py-3"><details><summary className="flex cursor-pointer justify-between gap-4"><span className="font-semibold">{r.name}</span><span className="text-soft">{here.length - none.length} of {here.length} countries have recipes</span></summary><p className="mt-2 text-[15px] text-soft">{none.length ? `None yet: ${none.map((c) => c.name).join(", ")}` : "Every country has at least one."}</p></details></li>; })}</ul>
        {unused.length > 0 && <p className="mt-3 text-soft">Cuisines without recipes: {unused.map((c) => c.name).join(", ")}.</p>}</section>
      <section><h2 className="mb-3 text-2xl">Possible duplicates</h2>{pairs.length ? <ul className="card divide-y divide-line px-5">{pairs.map(([a, b]) => <li key={a.id + b.id} className="py-2.5">{recipe(a)} and {recipe(b)}</li>)}</ul> : <p className="text-soft">None found.</p>}</section>
      <section><h2 className="mb-3 text-2xl">Recipes to look at</h2>{flagged.length ? <ul className="card divide-y divide-line px-5">{flagged.slice(0, 50).map(([r, n]) => <li key={r.id} className="py-2.5">{recipe(r)}<span className="block text-[15px] text-soft">{n.join(" ")}</span></li>)}</ul> : <p className="text-soft">Nothing flagged.</p>}</section>
      <section><h2 className="mb-1 text-2xl">Languages</h2><p className="mb-3 text-soft">How much of the interface is translated, out of {ALL_TEXTS.length} texts. Anything missing appears in English. No native speaker has reviewed these yet.</p>
        <ul className="card grid gap-x-8 px-5 py-2 sm:grid-cols-2">{messages.map(([l, m]) => <li key={l.code} className="flex justify-between py-1.5"><span>{l.native}</span><span className="text-soft">{m ? `${Math.round((ALL_TEXTS.filter((k) => m[k]).length / ALL_TEXTS.length) * 100)}% interface` : "Original"}, {(translated.data ?? []).filter((x) => x.lang === l.code).length} published recipes</span></li>)}</ul></section>
    </div>
  );
}

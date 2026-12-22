import { getCountries, getCuisines } from "@/lib/data/world";
import { CATALOG, foreignMatches, localName, slug } from "@/lib/domain/catalog";
import { byName } from "@/lib/i18n/countries";
import { getLang, getT } from "@/lib/i18n/server";
import { getUser, supabaseServer } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const q = slug((new URL(req.url).searchParams.get("q") ?? "").slice(0, 100));
  if (!q) return Response.json({ suggestions: [] });
  const [lang, t, countries, cuisines] = await Promise.all([getLang(), getT(), getCountries(), getCuisines()]);
  const starts = (name: string) => ` ${slug(name)}`.includes(` ${q}`);
  const { data } = await (await supabaseServer()).from("library_recipes").select("title, local_title").eq("status", "published").ilike("search_text", `%${q}%`).order("title").limit(5).returns<{ title: string; local_title: string | null }[]>();
  const search = (s: string) => `/explore/search?q=${encodeURIComponent(s)}`;
  const foods = [...new Set([...foreignMatches(q), ...CATALOG.filter((c) => starts(c.name) || c.aliases.some(starts))])].slice(0, 3);
  const suggestions = [
    ...(byName(countries, lang).filter((c) => starts(c.name) || starts(countries.find((x) => x.code === c.code)!.name)).slice(0, 3).map((c) => ({ label: c.name, hint: t("Country"), href: `/explore/${c.code}` }))),
    ...cuisines.filter((c) => starts(c.name)).slice(0, 2).map((c) => ({ label: c.name, hint: t("Cuisine"), href: `/explore/search?cuisine=${encodeURIComponent(c.name)}` })),
    ...(data ?? []).map((r) => ({ label: r.title, hint: r.local_title ?? t("Recipe"), href: search(r.title) })),
    ...foods.map((f) => ({ label: localName(f.name, lang), hint: t("Ingredient"), href: search(f.name) })),
  ];
  return Response.json({ suggestions: suggestions.filter((s, i) => suggestions.findIndex((x) => x.href === s.href) === i).slice(0, 9) });
}

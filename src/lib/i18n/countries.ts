import { localeTag } from "./languages";

/** Countries named and sorted the way the reader's language does it. */
export function byName<C extends { code: string; name: string }>(countries: C[], lang: string): { code: string; name: string }[] {
  const names = new Intl.DisplayNames(localeTag(lang), { type: "region", fallback: "none" });
  return countries.map((c) => ({ code: c.code, name: names.of(c.code) ?? c.name })).sort((a, b) => a.name.localeCompare(b.name, localeTag(lang)));
}

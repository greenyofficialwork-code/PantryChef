"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { useT } from "./i18n";
import { Button, cx } from "./ui";

interface Suggestion { label: string; hint: string; href: string }

/** Search across countries, cuisines, dishes and ingredients, with suggestions as you type. */
export function SearchBox({ initial = "", hidden = {} }: { initial?: string; hidden?: Record<string, string> }) {
  const t = useT();
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState(initial);
  const [found, setFound] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);
  useEffect(() => {
    const stop = new AbortController();
    const wait = setTimeout(() => {
      if (!open || !q.trim()) return setFound([]);
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : { suggestions: [] })).then((r) => setFound(r.suggestions), () => {});
    }, 180);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [q, open]);
  const go = (href: string) => { setOpen(false); router.push(href); };
  return (
    <form role="search" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go(cursor >= 0 ? found[cursor].href : `/explore/search?${new URLSearchParams({ ...hidden, q })}`); }}>
      <div className="relative min-w-0 flex-1">
        <Search size={18} aria-hidden className="absolute start-3.5 top-1/2 -translate-y-1/2 text-soft" />
        <input
          type="search" className="field ps-10" value={q} maxLength={100} autoComplete="off" aria-label={t("Search recipes")} placeholder={t("A dish, country, ingredient or method")}
          role="combobox" aria-expanded={open && found.length > 0} aria-controls={id} aria-activedescendant={cursor >= 0 ? `${id}-${cursor}` : undefined}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setCursor(-1); }} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if (!found.length || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
            e.preventDefault();
            setCursor((c) => (e.key === "ArrowDown" ? (c + 1) % found.length : c <= 0 ? found.length - 1 : c - 1));
          }}
        />
        {open && found.length > 0 && (
          <ul id={id} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-line bg-white shadow-lift">
            {found.map((s, i) => <li key={s.href} id={`${id}-${i}`} role="option" aria-selected={i === cursor} onMouseDown={(e) => { e.preventDefault(); go(s.href); }} className={cx("flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4", i === cursor ? "bg-sage" : "hover:bg-paper")}><span>{s.label}</span><span className="text-sm text-soft">{s.hint}</span></li>)}
          </ul>
        )}
      </div>
      <Button type="submit">{t("Search")}</Button>
    </form>
  );
}

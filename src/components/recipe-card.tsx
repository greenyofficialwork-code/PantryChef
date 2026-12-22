"use client";
import { useLang, useT } from "@/components/i18n";
import { Clock, Heart, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { openCookbookRecipe, updateRecipe } from "@/app/actions/recipes";
import type { RecipeCardData } from "@/lib/data/types";
import { formatMinutes } from "@/lib/domain/duration";
import { matchLabel, type RecipeMatch } from "@/lib/domain/matching";
import { localName } from "@/lib/domain/catalog";
import { KINDS } from "@/lib/domain/library";
import { LEVELS, type RecipeData } from "@/lib/domain/recipe";
import { postJson } from "@/lib/upload";
import { Photo } from "./photo";
import { RecipeArt } from "./recipe-art";
import { useToast } from "./toast";
import { cx, Spinner } from "./ui";

/** A recipe's picture: its photo, or an illustration while there isn't one. Photos cost money, so one is only made when asked for. */
export function RecipeImage({ id, data, url, generate, onFail, className }: { id: string | null; data: RecipeData; url: string | null; generate?: boolean; onFail?: (message: string) => void; className?: string }) {
  const t = useT();
  const [made, setMade] = useState<string | null>(null);
  const src = url ?? made;
  const wanted = Boolean(generate && id && !src);
  const failed = useRef(onFail);
  useEffect(() => {
    failed.current = onFail;
  }, [onFail]);
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    postJson<{ url: string | null }>(`/api/recipes/${id}/image`).then((r) => {
      if (!r.url) throw new Error("The photo couldn't be loaded. Please try again.");
      if (live) setMade(r.url);
    }).catch((e: Error) => live && failed.current?.(e.message));
    return () => void (live = false);
  }, [wanted, id]);
  return (
    <div className={cx("relative overflow-hidden", className)}>
      {src ? <Photo src={src} alt={data.title} className="size-full object-cover" /> : <RecipeArt recipe={data} className="size-full" />}
      {wanted && <span className="absolute bottom-3 start-3 flex items-center gap-2 rounded-full bg-card/90 px-3 py-1.5 text-sm"><Spinner className="size-3.5" />{t("Plating a photo")}</span>}
    </div>
  );
}

export function MatchBadge({ match, long }: { match: RecipeMatch; long?: boolean }) {
  const t = useT();
  const { percent } = match;
  const tone = percent === 100 ? "bg-sage text-leaf-deep" : percent >= 75 ? "bg-honey text-honey-ink" : "bg-sand text-soft";
  return <span className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold", tone)}><span className="tabular-nums">{percent}%</span>{long && <span className="font-medium">{matchLabel(percent, t)}</span>}</span>;
}

export function RecipeCard({ card }: { card: RecipeCardData }) {
  const t = useT();
  const { data, match } = card;
  const toast = useToast();
  const [opening, startOpening] = useTransition();
  const [liked, setLiked] = useState(card.isFavorite);
  const lang = useLang();
  const missing = match.missing.map((m) => localName(m.ingredient.name, lang));
  const title = <span className="after:absolute after:inset-0">{data.title}</span>;

  return (
    <article className="card group relative flex flex-col overflow-hidden transition-shadow hover:shadow-lift">
      <RecipeImage id={card.id} data={data} url={card.imageUrl} className="aspect-3/2" />
      {card.id && (
        <button
          type="button" aria-label={t("Save {title} to favorites", { title: data.title })} aria-pressed={liked}
          onClick={async () => { const next = !liked; setLiked(next); const r = await updateRecipe(card.id!, { is_favorite: next }); if (!r.ok) { setLiked(!next); toast(r.error, "error"); } }}
          className="absolute end-3 top-3 z-10 grid size-11 place-items-center rounded-full bg-card/90 text-clay shadow-card"
        ><Heart size={20} fill={liked ? "currentColor" : "none"} /></button>
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between gap-2"><MatchBadge match={match} />{opening ? <Spinner /> : <span className="text-sm text-soft">{data.cuisine}</span>}</div>
        <h3 className="text-xl">
          {card.id ? <Link href={`/recipes/${card.id}`}>{title}</Link> : <button type="button" className="text-start" disabled={opening} onClick={() => startOpening(async () => { await openCookbookRecipe(card.slug!); })}>{title}</button>}
        </h3>
        {data.local_title && data.local_title.toLowerCase() !== data.title.toLowerCase() && <p className="mt-0.5 text-[15px] text-soft"><bdi>{data.local_title}</bdi></p>}
        {card.conflicts.length > 0 && <p className="mt-1.5 text-[15px] font-semibold text-clay">{t("Not for you: contains {names}.", { names: card.conflicts.map((c) => localName(c, lang)).join(", ") })}</p>}
        <p className="mt-1.5 text-[15px] text-soft">{match.percent === 100 ? t("You have everything.") : missing.length > 3 ? t("Still need {names} and {n} more.", { names: missing.slice(0, 3).join(", "), n: missing.length - 3 }) : t("Still need {names}.", { names: missing.join(", ") })}</p>
        {match.usesExpiring.length > 0 && <p className="mt-1 text-[15px] font-medium text-clay">{t("Uses up your {names}.", { names: match.usesExpiring.slice(0, 2).join(", ").toLowerCase() })}</p>}
        <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-sm text-soft">
          <span className="flex items-center gap-1.5"><Clock size={15} />{formatMinutes(data.total_minutes, lang)}</span>
          <span className="flex items-center gap-1.5"><Users size={15} />{data.servings}</span>
          <span>{t(LEVELS[data.difficulty])}</span>{card.kind && <span>{t(KINDS[card.kind].label)}</span>}
        </p>
      </div>
    </article>
  );
}
export const CardGrid = ({ children }: { children: React.ReactNode }) => <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{children}</div>;

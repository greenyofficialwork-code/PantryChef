"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RecipeRow } from "@/lib/data/types";
import type { RecipeData } from "@/lib/domain/recipe";
import type { RecipeTranslation } from "@/lib/domain/translation";
import { postJson } from "@/lib/upload";
import { useLang } from "./i18n";

export const needsTranslation = (r: RecipeData, lang: string) => (r.lang ?? "en") !== lang;

/** Translates a recipe the first time it's opened in another language, then keeps the result. */
export function useTranslation(recipe: RecipeRow, published: RecipeTranslation | null, aiReady: boolean) {
  const lang = useLang();
  const router = useRouter();
  const translation = needsTranslation(recipe.data, lang) ? (published ?? recipe.translations[lang] ?? null) : null;
  const wanted = aiReady && !translation && needsTranslation(recipe.data, lang);
  const [failed, setFailed] = useState(false);
  const asked = useRef("");
  const run = useCallback(() => {
    setFailed(false);
    postJson(`/api/recipes/${recipe.id}/translate`, { lang }).then(() => router.refresh(), () => setFailed(true));
  }, [recipe.id, lang, router]);
  useEffect(() => {
    if (!wanted || asked.current === lang) return;
    asked.current = lang;
    postJson(`/api/recipes/${recipe.id}/translate`, { lang }).then(() => router.refresh(), () => setFailed(true));
  }, [wanted, lang, recipe.id, router]);
  return { translation, retry: run, status: failed ? "failed" : wanted ? "working" : "none" } as const;
}

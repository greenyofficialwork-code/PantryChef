import { z } from "zod";
import { aiFor, aiRoute, BadRequest, readJson } from "@/lib/ai";
import { translateSystem } from "@/lib/ai/prompts";
import { AiError } from "@/lib/ai/types";
import type { LibraryRow } from "@/lib/data/types";
import { isAdmin } from "@/lib/data/world";
import { checkTranslation, translatable, translationSchema } from "@/lib/domain/translation";
import { LANGUAGE_CODES, languageOf } from "@/lib/i18n/languages";
import { supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 120;
export const POST = aiRoute(async (req) => {
  if (!(await isAdmin())) throw new BadRequest("Only administrators can do that.");
  const { recipeId, lang } = await readJson(req, z.object({ recipeId: z.uuid(), lang: z.enum(LANGUAGE_CODES) }));
  const db = await supabaseServer();
  const { data: row } = await db.from("library_recipes").select("data, version").eq("id", recipeId).maybeSingle<Pick<LibraryRow, "data" | "version">>();
  if (!row) throw new BadRequest("That recipe doesn't exist.");
  const result = await (await aiFor("translate")).structured({ name: "translation", schema: translationSchema, system: translateSystem(languageOf(lang).name), user: JSON.stringify(translatable(row.data)) });
  const data = checkTranslation(row.data, result);
  if (!data) throw new AiError("failed");
  const { error } = await db.from("library_recipe_translations").upsert({ recipe_id: recipeId, lang, data, version: row.version, reviewed: false, updated_at: new Date().toISOString() });
  if (error) throw new Error(`saving translation failed: ${error.code}`);
  return Response.json({ ok: true });
});

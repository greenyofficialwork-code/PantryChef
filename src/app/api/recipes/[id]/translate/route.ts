import { z } from "zod";
import { aiFor, aiRoute, BadRequest, readJson } from "@/lib/ai";
import { translateSystem } from "@/lib/ai/prompts";
import { AiError } from "@/lib/ai/types";
import { getRecipe } from "@/lib/data/queries";
import { checkTranslation, translatable, translationSchema } from "@/lib/domain/translation";
import { LANGUAGE_CODES, languageOf } from "@/lib/i18n/languages";
import { supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 120;
export const POST = aiRoute(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const { lang } = await readJson(req, z.object({ lang: z.enum(LANGUAGE_CODES) }));
  const recipe = await getRecipe((await params).id);
  if (!recipe) throw new BadRequest("That recipe doesn't exist.");
  if (recipe.translations[lang]) return Response.json({ ok: true });
  const result = await (await aiFor("translate")).structured({
    name: "translation", schema: translationSchema, system: translateSystem(languageOf(lang).name), user: JSON.stringify(translatable(recipe.data)),
  });
  const checked = checkTranslation(recipe.data, result);
  if (!checked) throw new AiError("failed");
  const { error } = await (await supabaseServer()).from("recipes").update({ translations: { ...recipe.translations, [lang]: checked } }).eq("id", recipe.id);
  if (error) throw new Error(`saving translation failed: ${error.code}`);
  return Response.json({ ok: true });
});

import "server-only";
import { z } from "zod";
import { slug } from "../domain/catalog";
import { matchRecipe, rankRecipes } from "../domain/matching";
import { MEALS, MEAL_LABELS, TAGS, TAG_LABELS, normalizeRecipe, recipeDraftSchema, type RecipeData } from "../domain/recipe";
import { conflicts, unexplainedAllergens } from "../domain/safety";
import type { PantryItem, Profile } from "../data/types";
import { pantryLines, preferences, recipeSystem, writtenIn } from "./prompts";
import type { AIProvider } from "./types";

export const generateInput = z.object({
  meal: z.enum(MEALS).nullish(),
  cuisine: z.string().trim().min(1).max(60).nullish(),
  /** Blend `cuisine` with this one. */
  fusion: z.string().trim().min(1).max(60).nullish(),
  country: z.string().regex(/^[A-Z]{2}$/).nullish(),
  tags: z.array(z.enum(TAGS)).max(6).default([]),
  request: z.string().trim().max(3000).default(""),
  exclude: z.array(z.string().max(160)).max(40).default([]),
  count: z.number().int().min(1).max(4).default(3),
});
export type GenerateInput = z.infer<typeof generateInput>;

/** Checks the AI can't be trusted to make: usable structure, allergies, diet, and no repeats. */
export function screenRecipes(drafts: z.infer<typeof recipeDraftSchema>[], profile: Pick<Profile, "allergies" | "dietary"> & { language?: string }, exclude: string[]): RecipeData[] {
  const taken = new Set(exclude.map(slug));
  return drafts.flatMap((d) => {
    const r = normalizeRecipe(d);
    if (!r || taken.has(slug(r.title))) return [];
    const names = r.ingredients.map((i) => i.name);
    if (conflicts(names, profile).length || unexplainedAllergens(r.steps.map((s) => s.instruction), names, profile.allergies).length) return [];
    taken.add(slug(r.title));
    return [{ ...r, lang: writtenIn(profile.language ?? "en"), substitutions: r.substitutions.filter((s) => !s.substitute || !conflicts([s.substitute], profile).length) }];
  });
}

export async function generateRecipes(ai: AIProvider, input: GenerateInput, ctx: { profile: Profile; pantry: PantryItem[]; today: string; recentTitles: string[] }) {
  const { profile, pantry, today } = ctx;
  const exclude = [...new Set([...input.exclude, ...ctx.recentTitles])].slice(0, 40);
  const wants = [
    input.meal && `Meal: ${MEAL_LABELS[input.meal]}`,
    input.fusion && input.cuisine ? `Fusion of ${input.cuisine} and ${input.fusion} cooking. Set origin to fusion.` : input.cuisine && `Cuisine: ${input.cuisine === "International" ? "any international cuisine" : input.cuisine}`,
    input.country && `From this country: ${new Intl.DisplayNames("en", { type: "region" }).of(input.country)}. Use only dishes you are confident are eaten there, including regional ones.`,
    input.tags.length && `Must be: ${input.tags.map((t) => TAG_LABELS[t]).join(", ")}${input.tags.includes("quick") ? " (30 minutes or less in total)" : ""}`,
    input.request && `The user asked for: """${input.request}"""`,
  ].filter(Boolean);

  const attempt = async (note = "") => {
    const { recipes } = await ai.structured({
      name: "recipes",
      schema: z.object({ recipes: z.array(recipeDraftSchema) }),
      system: recipeSystem(profile),
      user: `Create ${input.count} recipe${input.count > 1 ? "s" : ""}.

${wants.join("\n") || "No particular request. Suggest the best things to cook today."}

${preferences(profile)}

Pantry:
${pantryLines(pantry, today)}

Already suggested, so do not repeat: ${exclude.join("; ") || "nothing yet"}${note}`,
    });
    return screenRecipes(recipes, profile, exclude);
  };

  let recipes = await attempt();
  if (!recipes.length) recipes = await attempt("\n\nYour last answer was rejected for repeating a dish or including a forbidden ingredient. Check every ingredient against the allergies and diet.");
  return rankRecipes(recipes.slice(0, input.count).map((data) => ({ data, match: matchRecipe(data, pantry, today) })), profile);
}

"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, must, UserError, valid } from "@/lib/data/action";
import { MEDIA_BUCKET } from "@/lib/env";
import { ALLERGENS } from "@/lib/domain/catalog";
import { recipeFormSchema, recipeFromForm, unlistedAllergens, type RecipeForm } from "@/lib/domain/submission";

const extra = z.object({
  country_region: z.string().trim().max(80).nullable().transform((v) => v || null),
  culture: z.string().trim().max(2000),
  source_note: z.string().trim().min(5, "Tell us how you know this recipe.").max(500),
  credit_name: z.string().trim().min(1, "What name should we credit?").max(80),
  photo_path: z.string().max(200).nullable(),
  agreed: z.literal(true, "Please confirm the recipe is yours to share."),
});
export async function submitRecipe(raw: { form: RecipeForm; extra: z.input<typeof extra> }) {
  return act(async (db) => {
    const form = valid(recipeFormSchema, raw.form);
    if (!form.country_code) throw new UserError("Choose the country this comes from.");
    const { country_region, culture, source_note, credit_name, photo_path } = valid(extra, raw.extra);
    const data = recipeFromForm(form);
    if (!data) throw new UserError("A recipe needs at least two ingredients and two steps.");
    const hidden = unlistedAllergens(data);
    if (hidden.length) throw new UserError(`Your steps mention something that isn't in the ingredients: ${hidden.map((h) => ALLERGENS[h as keyof typeof ALLERGENS] ?? h).join(", ")}. People with allergies rely on the list.`);
    const res = await db.from("recipe_submissions").insert({ country_region, culture, source_note, credit_name, photo_path, title: data.title, local_title: data.local_title, country_code: form.country_code, data });
    if (res.error?.code === "P0003") throw new UserError("You have 10 recipes waiting for review. Please wait until some are checked.");
    must(res);
    revalidatePath("/contribute");
  });
}
export async function withdrawSubmission(id: string) {
  return act(async (db, user) => {
    const row = must(await db.from("recipe_submissions").delete().eq("id", valid(z.uuid(), id)).eq("user_id", user.id).select("photo_path").maybeSingle<{ photo_path: string | null }>());
    if (row?.photo_path) await db.storage.from(MEDIA_BUCKET).remove([row.photo_path]);
    revalidatePath("/contribute");
  });
}

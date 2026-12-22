import { aiFor, aiRoute, BadRequest } from "@/lib/ai";
import { photoPrompt } from "@/lib/ai/prompts";
import { getRecipe, signPaths } from "@/lib/data/queries";
import { MEDIA_BUCKET } from "@/lib/env";
import { requireUser, supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 180;

export const POST = aiRoute<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const { id } = await ctx.params;
  const [user, recipe] = await Promise.all([requireUser(), getRecipe(id)]);
  if (!recipe) throw new BadRequest("That recipe doesn't exist.");
  if (!recipe.image_path) {
    const image = await (await aiFor("images")).image(photoPrompt(recipe.data));
    const db = await supabaseServer();
    const path = `${user.id}/recipes/${id}.jpg`;
    const { error } = await db.storage.from(MEDIA_BUCKET).upload(path, image, { contentType: "image/jpeg", upsert: true });
    if (error) throw new Error(`image upload failed: ${error.message}`);
    const saved = await db.from("recipes").update({ image_path: path }).eq("id", id);
    if (saved.error) throw new Error(`saving image failed: ${saved.error.code}`);
    recipe.image_path = path;
  }
  return Response.json({ url: (await signPaths([recipe.image_path])).get(recipe.image_path) ?? null });
});

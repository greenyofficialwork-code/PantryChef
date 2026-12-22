"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, must, UserError, valid } from "@/lib/data/action";
import type { CookingSession, PantryItem } from "@/lib/data/types";

const uuid = z.uuid();
const servings = z.number().min(0.5).max(100);

export async function startCooking(recipeId: string, count: number) {
  return act(async (db) => {
    valid(uuid, recipeId);
    const find = () => db.from("cooking_sessions").select("*").eq("recipe_id", recipeId).eq("status", "active").maybeSingle<CookingSession>();
    const existing = must(await find());
    if (existing) return existing;
    const recipe = must(await db.from("recipes").select("title").eq("id", recipeId).maybeSingle<{ title: string }>());
    if (!recipe) throw new UserError("That recipe doesn't exist.");
    const res = await db.from("cooking_sessions").insert({ recipe_id: recipeId, recipe_title: recipe.title, servings: valid(servings, count) }).select("*").single<CookingSession>();
    // Another tab got there first: use its session.
    if (res.error?.code === "23505") return must(await find())!;
    return must(res)!;
  });
}

export async function saveProgress(sessionId: string, step: number) {
  return act(async (db) => void must(await db.from("cooking_sessions").update({ current_step: valid(z.number().int().min(0).max(200), step) }).eq("id", valid(uuid, sessionId)).eq("status", "active")));
}

export async function finishCooking(input: { sessionId: string; recipeId: string; rating: number | null; notes: string; pantry: { id: string; after: number | null }[] }) {
  return act(async (db) => {
    const v = valid(z.object({
      sessionId: uuid, recipeId: uuid, rating: z.number().int().min(1).max(5).nullable(), notes: z.string().max(4000),
      pantry: z.array(z.object({ id: uuid, after: z.number().min(0).max(1_000_000).nullable() })).max(100),
    }), input);
    // Claim the session first, so pressing the button twice can't take ingredients out twice.
    const claimed = must(await db.from("cooking_sessions").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", v.sessionId).eq("status", "active").select("id"));
    if (!claimed?.length) return;
    must(await db.from("recipes").update({ notes: v.notes, ...(v.rating ? { rating: v.rating } : {}) }).eq("id", v.recipeId));
    if (v.pantry.length) {
      const rows = must(await db.from("pantry_items").select("id, use_count").in("id", v.pantry.map((p) => p.id)).returns<Pick<PantryItem, "id" | "use_count">[]>())!;
      await Promise.all(rows.map(async (r) => {
        const after = v.pantry.find((p) => p.id === r.id)!.after;
        must(await db.from("pantry_items").update({ use_count: r.use_count + 1, ...(after === null ? {} : { quantity: after }) }).eq("id", r.id));
      }));
    }
    revalidatePath("/", "layout");
  });
}

export async function abandonCooking(sessionId: string) {
  return act(async (db) => {
    must(await db.from("cooking_sessions").update({ status: "abandoned" }).eq("id", valid(uuid, sessionId)).eq("status", "active"));
    revalidatePath("/", "layout");
  });
}

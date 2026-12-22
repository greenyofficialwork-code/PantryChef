"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { act, must, UserError, valid } from "@/lib/data/action";
import { MEDIA_BUCKET } from "@/lib/env";
import { DIETS } from "@/lib/domain/safety";
import { CUISINES } from "@/lib/domain/recipe";

const input = z.object({
  display_name: z.string().trim().min(1, "Tell us what to call you.").max(80),
  language: z.enum(["en", "fil", "taglish"]),
  skill_level: z.enum(["beginner", "intermediate", "advanced"]),
  dietary: z.array(z.enum(Object.keys(DIETS) as [string, ...string[]])).max(20),
  allergies: z.array(z.string().trim().min(1).max(40)).max(40),
  cuisines: z.array(z.enum(CUISINES)).max(20),
});
export type ProfileInput = z.input<typeof input>;

export async function saveProfile(raw: ProfileInput) {
  return act(async (db, user) => {
    must(await db.from("profiles").update(valid(input, raw)).eq("id", user.id));
    revalidatePath("/", "layout");
  });
}

export async function setAvatar(path: string | null) {
  return act(async (db, user) => {
    if (path && !path.startsWith(`${user.id}/`)) throw new UserError("That photo couldn't be used.");
    const old = must(await db.from("profiles").select("avatar_path").eq("id", user.id).single<{ avatar_path: string | null }>());
    must(await db.from("profiles").update({ avatar_path: path }).eq("id", user.id));
    if (old?.avatar_path && old.avatar_path !== path) await db.storage.from(MEDIA_BUCKET).remove([old.avatar_path]);
    revalidatePath("/", "layout");
  });
}

export async function clearChat() {
  return act(async (db, user) => {
    must(await db.from("chat_messages").delete().eq("user_id", user.id));
    revalidatePath("/assistant");
  });
}

export async function deleteAccount() {
  const res = await act(async (db, user) => {
    const [pantry, recipes, profile] = await Promise.all([
      db.from("pantry_items").select("photo_path").not("photo_path", "is", null),
      db.from("recipes").select("image_path").not("image_path", "is", null),
      db.from("profiles").select("avatar_path").eq("id", user.id).single(),
    ]);
    const files = [...(pantry.data ?? []).map((p) => p.photo_path), ...(recipes.data ?? []).map((r) => r.image_path), profile.data?.avatar_path].filter(Boolean) as string[];
    if (files.length) must(await db.storage.from(MEDIA_BUCKET).remove(files));
    must(await db.rpc("delete_account"));
    await db.auth.signOut({ scope: "local" });
  });
  if (!res.ok) return res;
  redirect("/login");
}

export async function finishTutorial(name: "welcome" | "cooking") {
  return act(async (db, user) => {
    const tutorial = valid(z.enum(["welcome", "cooking"]), name);
    const { tutorials_seen: seen } = must(await db.from("profiles").select("tutorials_seen").eq("id", user.id).single<{ tutorials_seen: string[] }>())!;
    if (seen.includes(tutorial)) return;
    must(await db.from("profiles").update({ tutorials_seen: [...seen, tutorial] }).eq("id", user.id));
    revalidatePath("/", "layout");
  });
}

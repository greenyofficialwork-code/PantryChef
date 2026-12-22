"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { act, must, UserError, valid } from "@/lib/data/action";
import { MEDIA_BUCKET } from "@/lib/env";
import { DIETS } from "@/lib/domain/safety";
import { SYSTEM_KEYS } from "@/lib/domain/measure";
import { EQUIPMENT_KEYS } from "@/lib/domain/equipment";
import { LANGUAGE_CODES } from "@/lib/i18n/languages";

const input = z.object({
  display_name: z.string().trim().min(1, "Tell us what to call you.").max(80),
  language: z.enum(LANGUAGE_CODES),
  skill_level: z.enum(["beginner", "intermediate", "advanced"]),
  dietary: z.array(z.enum(Object.keys(DIETS) as [string, ...string[]])).max(20),
  allergies: z.array(z.string().trim().min(1).max(40)).max(40),
  cuisines: z.array(z.string().min(1).max(60)).max(20),
  country: z.string().regex(/^[A-Z]{2}$/).nullable(),
  region: z.string().trim().max(80).nullable().transform((v) => v || null),
  units: z.enum(SYSTEM_KEYS),
  equipment: z.array(z.enum(EQUIPMENT_KEYS)).max(20),
});
export type ProfileInput = z.input<typeof input>;

export async function saveProfile(raw: ProfileInput) {
  return act(async (db, user) => {
    const profile = valid(input, raw);
    must(await db.from("profiles").update(profile).eq("id", user.id));
    (await cookies()).set("lang", profile.language, { path: "/", maxAge: 31_536_000, sameSite: "lax" });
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
    const [pantry, recipes, profile, shared] = await Promise.all([
      db.from("pantry_items").select("photo_path").not("photo_path", "is", null),
      db.from("recipes").select("image_path").not("image_path", "is", null),
      db.from("profiles").select("avatar_path").eq("id", user.id).single(),
      db.from("recipe_submissions").select("photo_path").eq("user_id", user.id).not("photo_path", "is", null),
    ]);
    const files = [...(pantry.data ?? []).map((p) => p.photo_path), ...(recipes.data ?? []).map((r) => r.image_path), ...(shared.data ?? []).map((s) => s.photo_path), profile.data?.avatar_path].filter(Boolean) as string[];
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

"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, must, UserError, valid } from "@/lib/data/action";
import type { PantryItem } from "@/lib/data/types";
import { CATEGORY_KEYS, ingredientKey } from "@/lib/domain/catalog";
import { isExpired } from "@/lib/domain/expiry";
import { convert, toUnit, UNIT_KEYS } from "@/lib/domain/units";
import { MEDIA_BUCKET } from "@/lib/env";
import { getToday } from "@/lib/supabase/server";

const itemInput = z.object({
  name: z.string().trim().min(1, "Give the ingredient a name.").max(80),
  category: z.enum(CATEGORY_KEYS),
  quantity: z.number("Enter an amount.").min(0, "The amount can't be negative.").max(1_000_000, "That amount is too large."),
  unit: z.enum(UNIT_KEYS),
  expires_on: z.iso.date("Enter a valid date.").nullable().default(null),
  notes: z.string().trim().max(500, "Keep notes under 500 characters.").default(""),
  photo_path: z.string().max(200).nullable().default(null),
});
export type PantryInput = z.input<typeof itemInput>;

const ownPath = (path: string | null, userId: string) => {
  if (path && !path.startsWith(`${userId}/`)) throw new UserError("That photo couldn't be attached.");
};

/**
 * Adds ingredients, folding them into what's already there so the pantry never holds duplicates.
 * Amounts in units that can't be compared are reported back rather than guessed at.
 */
export async function addPantryItems(input: PantryInput[]) {
  return act(async (db, user) => {
    const items = valid(z.array(itemInput).min(1).max(100), input);
    const today = await getToday();
    const existing = new Map(must(await db.from("pantry_items").select("*").returns<PantryItem[]>())!.map((p) => [p.item_key, p]));
    let added = 0;
    let merged = 0;
    const skipped: { name: string; unit: string }[] = [];
    for (const i of items) {
      ownPath(i.photo_path, user.id);
      const key = ingredientKey(i.name);
      const old = existing.get(key);
      if (!old) {
        const row = must(await db.from("pantry_items").insert({ ...i, item_key: key }).select("*").single<PantryItem>());
        existing.set(key, row!);
        added++;
        continue;
      }
      const stale = old.quantity === 0 || isExpired(old.expires_on, today);
      const extra = convert(i.quantity, i.unit, toUnit(old.unit) ?? "pcs", key);
      if (!stale && extra === null) {
        skipped.push({ name: i.name, unit: old.unit });
        continue;
      }
      const patch = stale
        ? { quantity: i.quantity, unit: i.unit, expires_on: i.expires_on }
        : {
            quantity: Math.round((old.quantity + extra!) * 1000) / 1000,
            // Two batches in one entry: keep the earlier date so nothing is used too late.
            expires_on: [old.expires_on, i.expires_on].filter((d) => d !== null).sort()[0] ?? null,
          };
      const row = must(await db.from("pantry_items").update({ ...patch, ...(i.notes ? { notes: i.notes } : {}), ...(i.photo_path ? { photo_path: i.photo_path } : {}) }).eq("id", old.id).select("*").single<PantryItem>());
      existing.set(key, row!);
      merged++;
    }
    revalidatePath("/", "layout");
    return { added, merged, skipped };
  });
}

export async function updatePantryItem(id: string, input: PantryInput) {
  return act(async (db, user) => {
    const i = valid(itemInput, input);
    ownPath(i.photo_path, user.id);
    const res = await db.from("pantry_items").update({ ...i, item_key: ingredientKey(i.name) }).eq("id", valid(z.uuid(), id));
    if (res.error?.code === "23505") throw new UserError(`You already have ${i.name} in your pantry.`);
    must(res);
    revalidatePath("/", "layout");
  });
}

export async function setPantryQuantity(id: string, quantity: number) {
  return act(async (db) => {
    must(await db.from("pantry_items").update({ quantity: valid(itemInput.shape.quantity, quantity) }).eq("id", valid(z.uuid(), id)));
    revalidatePath("/", "layout");
  });
}

export async function deletePantryItems(ids: string[]) {
  return act(async (db) => {
    const rows = must(await db.from("pantry_items").delete().in("id", valid(z.array(z.uuid()).min(1).max(200), ids)).select("photo_path"));
    const photos = (rows ?? []).flatMap((r) => (r.photo_path ? [r.photo_path as string] : []));
    if (photos.length) await db.storage.from(MEDIA_BUCKET).remove(photos);
    revalidatePath("/", "layout");
  });
}

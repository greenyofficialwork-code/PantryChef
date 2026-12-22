"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, must, UserError, valid } from "@/lib/data/action";
import type { ShoppingItem } from "@/lib/data/types";
import { CATEGORY_KEYS, ingredientKey, resolveIngredient } from "@/lib/domain/catalog";
import { convert, toUnit, UNIT_KEYS } from "@/lib/domain/units";
import { addPantryItems } from "./pantry";

const input = z.object({
  name: z.string().trim().min(1, "What do you need to buy?").max(80),
  quantity: z.number().min(0).max(1_000_000).nullable(),
  unit: z.enum(UNIT_KEYS).nullable(),
  recipe_title: z.string().max(160).nullable().default(null),
});
export type ShoppingInput = z.input<typeof input>;

export async function addShoppingItems(raw: ShoppingInput[]) {
  return act(async (db) => {
    const items = valid(z.array(input).min(1).max(60), raw);
    const open = new Map(must(await db.from("shopping_items").select("*").is("purchased_at", null).returns<ShoppingItem[]>())!.map((s) => [s.item_key, s]));
    for (const i of items) {
      const key = ingredientKey(i.name);
      const old = open.get(key);
      if (!old) {
        const known = resolveIngredient(i.name);
        const row = must(await db.from("shopping_items").insert({ ...i, item_key: key, category: known?.category ?? "other" }).select("*").single<ShoppingItem>());
        open.set(key, row!);
        continue;
      }
      const from = toUnit(i.unit);
      const to = toUnit(old.unit);
      const extra = i.quantity != null && from && to ? convert(i.quantity, from, to, key) : null;
      if (old.quantity == null || extra == null) continue; // Already listed; amounts that can't be combined stay as they are.
      // Adding the same recipe twice shouldn't double the shopping.
      const quantity = i.recipe_title && old.recipe_title === i.recipe_title ? Math.max(old.quantity, extra) : old.quantity + extra;
      must(await db.from("shopping_items").update({ quantity: Math.round(quantity * 1000) / 1000 }).eq("id", old.id));
    }
    revalidatePath("/", "layout");
    return { count: items.length };
  });
}

export async function updateShoppingItem(id: string, patch: { quantity: number | null; unit: string | null }) {
  return act(async (db) => {
    must(await db.from("shopping_items").update(valid(input.pick({ quantity: true, unit: true }), patch)).eq("id", valid(z.uuid(), id)));
    revalidatePath("/shopping");
  });
}

export async function setPurchased(id: string, purchased: boolean) {
  return act(async (db) => {
    const res = await db.from("shopping_items").update({ purchased_at: purchased ? new Date().toISOString() : null }).eq("id", valid(z.uuid(), id));
    if (res.error?.code === "23505") throw new UserError("That's already on your list again.");
    must(res);
    revalidatePath("/shopping");
  });
}

export async function removeShoppingItems(ids: string[]) {
  return act(async (db) => {
    must(await db.from("shopping_items").delete().in("id", valid(z.array(z.uuid()).min(1).max(200), ids)));
    revalidatePath("/", "layout");
  });
}

/** Moves bought items into the pantry, then takes them off the list. */
export async function moveToPantry(raw: { id: string; quantity: number; unit: string; expires_on: string | null }[]) {
  return act(async (db) => {
    const moves = valid(z.array(z.object({ id: z.uuid(), quantity: z.number("Enter an amount.").positive("Enter an amount.").max(1_000_000), unit: z.enum(UNIT_KEYS), expires_on: z.iso.date().nullable() })).min(1).max(100), raw);
    const rows = new Map(must(await db.from("shopping_items").select("*").in("id", moves.map((m) => m.id)).returns<ShoppingItem[]>())!.map((r) => [r.id, r]));
    const known = moves.filter((m) => rows.has(m.id));
    if (!known.length) throw new UserError("Those items are no longer on your list.");
    const result = await addPantryItems(known.map((m) => {
      const row = rows.get(m.id)!;
      return { name: row.name, category: CATEGORY_KEYS.includes(row.category) ? row.category : "other", quantity: m.quantity, unit: m.unit, expires_on: m.expires_on };
    }));
    if (!result.ok) throw new UserError(result.error);
    const failed = known.filter((m) => result.data.skipped.some((s) => s.name === rows.get(m.id)!.name)).map((m) => m.id);
    const done = known.map((m) => m.id).filter((id) => !failed.includes(id));
    if (done.length) must(await db.from("shopping_items").delete().in("id", done));
    revalidatePath("/", "layout");
    return result.data;
  });
}

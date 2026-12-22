import "server-only";
import { requireUser, supabaseServer } from "../supabase/server";
import type { ActionResult } from "./types";

/** An error whose message is safe and useful to show the user. */
export class UserError extends Error {}

type Db = Awaited<ReturnType<typeof supabaseServer>>;

/** Runs a mutation as the signed-in user. Expected problems come back as messages, never as thrown errors. */
export async function act<T>(fn: (db: Db, user: { id: string }) => Promise<T>): Promise<ActionResult<T>> {
  const user = await requireUser();
  try {
    return { ok: true, data: await fn(await supabaseServer(), user) };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error("[action]", e instanceof Error ? e.message : JSON.stringify(e));
    return { ok: false, error: "That didn't save. Please try again." };
  }
}

export function must<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) throw new Error(`${res.error.code}: ${res.error.message}`);
  return res.data;
}

export function valid<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } } }, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new UserError(r.error.issues[0]?.message ?? "Please check what you entered.");
  return r.data;
}

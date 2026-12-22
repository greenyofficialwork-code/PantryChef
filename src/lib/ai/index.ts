import "server-only";
import { getUser, supabaseServer } from "../supabase/server";
import { openAIProvider } from "./openai";
import { AiError, type AIProvider } from "./types";

export const isAiConfigured = () => Boolean(process.env.OPENAI_API_KEY);

/** Requests per user per rolling 24 hours. Enforced in the database, so it can't be bypassed or reset. */
const DAILY = { recipes: 40, images: 25, scan: 25, chat: 150, voice: 300, transcribe: 300, translate: 60 };

export async function aiFor(kind: keyof typeof DAILY): Promise<AIProvider> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new AiError("not_configured");
  const { data, error } = await (await supabaseServer()).rpc("consume_ai_quota", { p_kind: kind, p_limit: DAILY[kind] });
  if (error) {
    console.error(`[ai] quota check failed: ${error.code}`);
    throw new AiError("failed");
  }
  if (!data) throw new AiError("quota");
  return openAIProvider(key);
}

/** Wraps an AI route: requires a user and turns failures into JSON the UI can show. */
export function aiRoute<C>(handler: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    if (!(await getUser())) return Response.json({ error: "Please sign in again." }, { status: 401 });
    try {
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof AiError) return Response.json({ error: e.message, code: e.code }, { status: e.status });
      if (e instanceof BadRequest) return Response.json({ error: e.message }, { status: 400 });
      console.error("[api]", e instanceof Error ? e.message : "unknown error");
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}
export class BadRequest extends Error {}
export async function readJson<T>(req: Request, schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }): Promise<T> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("That request wasn't valid.");
  return parsed.data;
}

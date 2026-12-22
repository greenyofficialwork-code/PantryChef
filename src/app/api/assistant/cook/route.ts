import { z } from "zod";
import { aiFor, aiRoute, BadRequest, readJson } from "@/lib/ai";
import { cookSystem, pantryLines, recipeContext } from "@/lib/ai/prompts";
import { getPantry, getProfile, getRecipe } from "@/lib/data/queries";
import { getToday } from "@/lib/supabase/server";
import type { Command } from "@/lib/voice/commands";

export const maxDuration = 60;

const input = z.object({
  recipeId: z.uuid(),
  transcript: z.string().trim().min(1).max(500),
  step: z.number().int().min(0).max(200),
  servings: z.number().min(0.5).max(100),
  timers: z.array(z.object({ name: z.string().max(60), status: z.string().max(10), secondsLeft: z.number() })).max(20),
  history: z.array(z.object({ said: z.string().max(500), reply: z.string().max(1000) })).max(4).default([]),
});
const ACTIONS = ["none", "next", "previous", "repeat", "goto", "timer_start", "timer_pause", "timer_resume", "timer_reset", "timer_adjust", "timer_status", "timer_dismiss", "finish"] as const;
const output = z.object({
  action: z.enum(ACTIONS),
  step: z.number().nullable().describe("goto only: the step number"),
  seconds: z.number().nullable().describe("timer_start length, or timer_adjust change (negative to remove time)"),
  timer_name: z.string().nullable().describe("Which timer, if they named one"),
  reply: z.string(),
});

/** Only a complete, sensible action becomes a command. Anything else is treated as conversation. */
function toCommand(o: z.infer<typeof output>, steps: number): Command | null {
  const name = o.timer_name?.trim() || undefined;
  const seconds = o.seconds && Math.abs(o.seconds) <= 86_400 ? Math.round(o.seconds) : undefined;
  switch (o.action) {
    case "none":
      return null;
    case "goto":
      return o.step && o.step >= 1 && o.step <= steps ? { type: "goto", step: Math.round(o.step) } : null;
    case "timer_adjust":
      return seconds ? { type: "timer_adjust", seconds, name } : null;
    case "timer_start":
      return { type: "timer_start", name, seconds: seconds && seconds > 0 ? seconds : undefined };
    case "timer_pause":
    case "timer_resume":
    case "timer_reset":
    case "timer_status":
      return { type: o.action, name };
    default:
      return { type: o.action };
  }
}

export const POST = aiRoute(async (req) => {
  const body = await readJson(req, input);
  const [profile, pantry, today, recipe] = await Promise.all([getProfile(), getPantry(), getToday(), getRecipe(body.recipeId)]);
  if (!recipe) throw new BadRequest("That recipe doesn't exist.");
  const step = recipe.data.steps[Math.min(body.step, recipe.data.steps.length - 1)];
  const result = await (await aiFor("voice")).structured({
    name: "cooking_reply",
    schema: output,
    fast: true,
    system: cookSystem(profile),
    user: `${recipeContext(recipe.data, body.servings)}

Current step: ${step.number}. ${step.instruction}
Timers: ${body.timers.map((t) => `${t.name} (${t.status}, ${Math.round(t.secondsLeft)}s left)`).join("; ") || "none"}
Pantry:
${pantryLines(pantry, today)}
${body.history.map((h) => `Earlier they said "${h.said}" and you answered "${h.reply}"`).join("\n")}

They just said: """${body.transcript}"""`,
  });
  return Response.json({ command: toCommand(result, recipe.data.steps.length), reply: result.reply.trim() });
});

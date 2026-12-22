import { aiFor, aiRoute, BadRequest } from "@/lib/ai";

export const maxDuration = 60;

/** Speech to text for browsers without built-in recognition. The recording is never stored. */
export const POST = aiRoute(async (req) => {
  const audio = (await req.formData().catch(() => null))?.get("audio");
  if (!(audio instanceof File) || !audio.type.startsWith("audio/") || audio.size < 200 || audio.size > 4_000_000) throw new BadRequest("I couldn't hear anything. Please try again.");
  const text = await (await aiFor("transcribe")).transcribe(audio, "Cooking voice commands in English, Filipino or Taglish: next step, start mo na yung timer, ilang minutes pa, ulitin mo, pause muna.");
  return Response.json({ text });
});

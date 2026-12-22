import { z } from "zod";
import { aiFor, aiRoute, readJson } from "@/lib/ai";
import { scanSystem } from "@/lib/ai/prompts";
import { CATEGORY_KEYS, ingredientKey, resolveIngredient } from "@/lib/domain/catalog";
import { UNIT_KEYS } from "@/lib/domain/units";

export const maxDuration = 120;

const input = z.object({ image: z.string().max(4_000_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/) });
const output = z.object({
  items: z.array(z.object({ name: z.string(), quantity: z.number(), unit: z.enum(UNIT_KEYS), category: z.enum(CATEGORY_KEYS), confidence: z.number() })),
});

/** Returns what the AI thinks it sees. Nothing is saved here: the user confirms the list first, and the photo isn't kept. */
export const POST = aiRoute(async (req) => {
  const { image } = await readJson(req, input);
  const { items } = await (await aiFor("scan")).structured({ name: "pantry_scan", schema: output, system: scanSystem, user: "What ingredients are in this photo?", imageDataUrl: image });
  const seen = new Set<string>();
  const detections = items.flatMap((i) => {
    const key = ingredientKey(i.name);
    if (!i.name.trim() || seen.has(key)) return [];
    seen.add(key);
    const known = resolveIngredient(i.name);
    return [{
      name: known?.name ?? i.name.trim().slice(0, 80),
      category: known?.category ?? i.category,
      unit: i.unit,
      quantity: Math.min(Math.max(i.quantity || 1, 0.1), 100_000),
      confidence: Math.min(1, Math.max(0, i.confidence)),
    }];
  });
  return Response.json({ detections: detections.sort((a, b) => b.confidence - a.confidence).slice(0, 60) });
});

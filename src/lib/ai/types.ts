import type { z } from "zod";

/** The one seam between PantryChef and an AI vendor. Implement this to swap providers. */
export interface AIProvider {
  structured<T extends z.ZodType>(req: { name: string; schema: T; system: string; user: string; imageDataUrl?: string; fast?: boolean }): Promise<z.infer<T>>;
  streamText(req: { system: string; messages: { role: "user" | "assistant"; content: string }[] }): AsyncIterable<string>;
  image(prompt: string): Promise<Buffer>;
  transcribe(audio: File, hint: string): Promise<string>;
}

export type AiErrorCode = "not_configured" | "quota" | "busy" | "refused" | "failed";
const MESSAGES: Record<AiErrorCode, [number, string]> = {
  not_configured: [503, "AI features aren't connected yet. Add an OpenAI API key on the server to turn them on."],
  quota: [429, "You've reached today's limit for this feature. It resets over the next 24 hours."],
  busy: [503, "The AI service is busy right now. Please try again in a minute."],
  refused: [422, "The AI couldn't help with that request. Try wording it differently."],
  failed: [502, "Something went wrong talking to the AI. Please try again."],
};
export class AiError extends Error {
  status: number;
  constructor(public code: AiErrorCode) {
    super(MESSAGES[code][1]);
    this.status = MESSAGES[code][0];
  }
}

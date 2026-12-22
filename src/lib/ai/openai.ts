import "server-only";
import type { z } from "zod";
import OpenAI, { APIConnectionError, APIError, RateLimitError } from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { AiError, type AIProvider } from "./types";

const MODEL = process.env.OPENAI_MODEL || "gpt-6.2-sol";
const FAST_MODEL = process.env.OPENAI_FAST_MODEL || MODEL;
const IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare";
const TRANSCRIBE_MODEL = process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-transcribe";
const EFFORT = (process.env.OPENAI_REASONING_EFFORT ?? "low") as "low" | "medium" | "high" | "none" | "";
const reasoning = EFFORT ? { reasoning: { effort: EFFORT } } : {};

function translate(e: unknown): never {
  if (e instanceof AiError) throw e;
  // Log the kind of failure, never the prompt: it contains the user's data.
  if (e instanceof APIError) console.error(`[ai] ${e.name} status=${e.status} code=${e.code}`);
  else console.error(`[ai] ${e instanceof Error ? e.name : "unknown error"}`);
  if (e instanceof APIError && e.status === 401) throw new AiError("not_configured");
  if (e instanceof RateLimitError || e instanceof APIConnectionError || (e instanceof APIError && (e.status ?? 0) >= 500)) throw new AiError("busy");
  throw new AiError("failed");
}

export function openAIProvider(apiKey: string): AIProvider {
  const client = new OpenAI({ apiKey, maxRetries: 2, timeout: 110_000 });
  return {
    async structured({ name, schema, system, user, imageDataUrl, fast }) {
      try {
        const res = await client.responses.parse({
          model: fast ? FAST_MODEL : MODEL,
          ...reasoning,
          store: false,
          instructions: system,
          input: [
            {
              role: "user",
              content: [{ type: "input_text", text: user }, ...(imageDataUrl ? [{ type: "input_image" as const, image_url: imageDataUrl, detail: "high" as const }] : [])],
            },
          ],
          text: { format: zodTextFormat(schema, name) },
        });
        if (res.output_parsed) return res.output_parsed as z.infer<typeof schema>;
        throw new AiError(res.output.some((o) => o.type === "message" && o.content.some((c) => c.type === "refusal")) ? "refused" : "failed");
      } catch (e) {
        translate(e);
      }
    },
    async *streamText({ system, messages }) {
      try {
        const stream = await client.responses.create({ model: MODEL, ...reasoning, store: false, stream: true, instructions: system, input: messages });
        for await (const event of stream) {
          if (event.type === "response.output_text.delta") yield event.delta;
          else if (event.type === "response.failed" || event.type === "error") throw new AiError("failed");
        }
      } catch (e) {
        translate(e);
      }
    },
    async image(prompt) {
      try {
        const res = await client.images.generate({ model: IMAGE_MODEL, prompt, size: "1536x1024", quality: "medium", output_format: "jpeg", output_compression: 82 });
        const b64 = res.data?.[0]?.b64_json;
        if (!b64) throw new AiError("failed");
        return Buffer.from(b64, "base64");
      } catch (e) {
        translate(e);
      }
    },
    async transcribe(audio, hint) {
      try {
        return (await client.audio.transcriptions.create({ model: TRANSCRIBE_MODEL, file: audio, prompt: hint, response_format: "json" })).text;
      } catch (e) {
        translate(e);
      }
    },
  };
}

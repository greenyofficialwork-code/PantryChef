import { z } from "zod";
import { aiFor, aiRoute, readJson } from "@/lib/ai";
import { chatSystem } from "@/lib/ai/prompts";
import { getChat, getPantry, getProfile } from "@/lib/data/queries";
import { getToday, supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 120;

export const POST = aiRoute(async (req) => {
  const { message } = await readJson(req, z.object({ message: z.string().trim().min(1).max(2000) }));
  const [profile, pantry, today, history, db] = await Promise.all([getProfile(), getPantry(), getToday(), getChat(16), supabaseServer()]);
  const ai = await aiFor("chat");
  const stream = ai.streamText({ system: chatSystem(profile, pantry, today), messages: [...history.map(({ role, content }) => ({ role, content })), { role: "user", content: message }] })[Symbol.asyncIterator]();
  // Wait for the first words so a failure can still be a proper error response.
  const first = await stream.next();

  const encoder = new TextEncoder();
  let text = "";
  return new Response(
    new ReadableStream({
      async start(controller) {
        try {
          for (let r = first; !r.done; r = await stream.next()) {
            text += r.value;
            controller.enqueue(encoder.encode(r.value));
          }
          if (text.trim())
            // One insert, so a conversation never ends up with a question and no answer.
            await db.from("chat_messages").insert([{ role: "user", content: message }, { role: "assistant", content: text.slice(0, 12000) }]);
          controller.close();
        } catch (e) {
          controller.error(e);
        }
      },
      async cancel() {
        await stream.return?.();
      },
    }),
    { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } },
  );
});

// A stand-in for the OpenAI API, for automated tests only. It speaks the same wire format as the real
// Responses, Images and Transcriptions endpoints, with canned answers. The app itself never uses it.
import http from "node:http";

const step = (title, instruction, extra = {}) => ({ title, instruction, estimated_seconds: 120, timer_required: false, timer_seconds: null, timer_label: null, temperature: null, ingredient_names: [], safety_note: null, doneness_cue: null, ...extra });
const ing = (name, quantity, unit, optional = false) => ({ name, quantity, unit, preparation: null, optional });
const recipe = (title, ingredients, steps, extra = {}) => ({
  title, description: `A test version of ${title}.`, local_title: null, country_code: "PH", origin: "adaptation", cuisine: "Filipino", meal_types: ["dinner"], tags: [], difficulty: "easy", prep_minutes: 10, cook_minutes: 20, rest_minutes: 0, servings: 2,
  ingredients, substitutions: [], steps, nutrition: { calories: 400, protein_g: 20, carbs_g: 40, fat_g: 12, fiber_g: 3, sugar_g: 4 }, ...extra,
});
const RECIPES = [
  recipe("Peanut Noodles", [ing("Peanut butter", 2, "tbsp"), ing("Spaghetti", 200, "g")], [step("Boil", "Boil the pasta for 9 minutes."), step("Mix", "Mix everything.")]),
  recipe("Vinegar Chicken", [ing("Chicken", 400, "g"), ing("Garlic", 4, "clove"), ing("Vinegar", 3, "tbsp")], [step("Sear", "Sear the chicken."), step("Simmer", "Cover and simmer for 15 minutes.", { timer_label: "Chicken" })], { substitutions: [{ ingredient: "Vinegar", substitute: "Calamansi", ratio: "Same amount", effect: "Fruitier and less sharp." }] }),
  recipe("Garlic Chicken Rice", [ing("Chicken", 300, "g"), ing("Garlic", 4, "clove"), ing("Rice", 200, "g"), ing("Water", 400, "ml")], [step("Brown the chicken", "Brown the chicken with the garlic for 5 minutes.", { timer_label: "Chicken", ingredient_names: ["Chicken", "Garlic"] }), step("Cook the rice", "Add the rice and water, cover, and simmer for 20 minutes.", { timer_label: "Rice", ingredient_names: ["Rice"], safety_note: "Chicken is safe at 74°C." }), step("Serve", "Rest briefly, then serve.")]),
];
export const requests = [];

function answer(body) {
  const format = body.text?.format?.name;
  const user = body.input?.at(-1)?.content;
  const text = typeof user === "string" ? user : (user ?? []).map((c) => c.text ?? "").join("\n");
  if (format === "recipes") return JSON.stringify({ recipes: /one full recipe/.test(text) ? [recipe("Assistant Tinola", [ing("Chicken", 300, "g"), ing("Ginger", 20, "g")], [step("Simmer", "Simmer for 30 minutes."), step("Serve", "Serve hot.")])] : RECIPES });
  if (format === "translation") {
    // Marks every text, so tests can see which ones were translated.
    const r = JSON.parse(text);
    const mark = (v) => (typeof v === "string" ? `[tr] ${v}` : Array.isArray(v) ? v.map(mark) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mark(x)])) : v);
    return JSON.stringify(mark(r));
  }
  if (format === "pantry_scan") return JSON.stringify({ items: [{ name: "bawang", quantity: 6, unit: "clove", category: "vegetables", confidence: 0.96 }, { name: "Mystery jar", quantity: 1, unit: "pcs", category: "other", confidence: 0.3 }] });
  if (format === "cooking_reply") {
    const said = text.match(/They just said: """(.*)"""/s)?.[1] ?? "";
    if (/kick off/i.test(said)) return JSON.stringify({ action: "timer_start", step: null, seconds: 420, timer_name: "sauce", reply: "" });
    return JSON.stringify({ action: "none", step: null, seconds: null, timer_name: null, reply: `Yes, butter works here. It browns faster than oil. (${/Current step: (\d+)/.exec(text)?.[1]})` });
  }
  return "Use your chicken first, since it expires soonest. A simple tinola with ginger and greens would be perfect tonight, and it takes about forty minutes.";
}
const envelope = (text, status = "completed") => ({
  id: "resp_test", object: "response", created_at: 1, status, model: "test", output: [{ id: "msg_1", type: "message", role: "assistant", status, content: [{ type: "output_text", text, annotations: [] }] }],
  error: null, incomplete_details: null, instructions: null, metadata: {}, parallel_tool_calls: true, tool_choice: "auto", tools: [], temperature: 1, top_p: 1, usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
});

export const server = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c)).on("end", async () => {
    const raw = Buffer.concat(chunks);
    const json = (o, status = 200) => (res.writeHead(status, { "content-type": "application/json" }), res.end(JSON.stringify(o)));
    if (req.url === "/requests") return json(requests);
    if (req.url.endsWith("/images/generations")) return json({ created: 1, data: [{ b64_json: JPEG }] });
    if (req.url.endsWith("/audio/transcriptions")) return json({ text: "next step" });
    if (!req.url.endsWith("/responses")) return json({ error: { message: "not found" } }, 404);
    const body = JSON.parse(raw);
    requests.push({ name: body.text?.format?.name ?? "chat", strict: body.text?.format?.strict, store: body.store, schema: body.text?.format?.schema, input: JSON.stringify(body.input).slice(0, 6000) });
    const text = answer(body);
    if (!body.stream) return setTimeout(() => json(envelope(text)), 400);
    res.writeHead(200, { "content-type": "text/event-stream" });
    let n = 0;
    const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, sequence_number: n++, ...data })}\n\n`);
    send("response.created", { response: { ...envelope("", "in_progress"), output: [] } });
    for (const word of text.split(/(?<= )/)) {
      send("response.output_text.delta", { item_id: "msg_1", output_index: 0, content_index: 0, delta: word, logprobs: [] });
      await new Promise((r) => setTimeout(r, 10));
    }
    send("response.completed", { response: envelope(text) });
    res.end();
  });
});
// A 1×1 JPEG.
const JPEG = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AR//Z";
server.listen(4010, "127.0.0.1", () => console.log("mock OpenAI on :4010"));

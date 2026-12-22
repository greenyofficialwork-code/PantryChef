// npm run translate -- es        Fills the texts missing from src/lib/i18n/messages/es.json with AI drafts.
// npm run translate -- --list    Only updates the list of texts (en.json).
import fs from "node:fs";
import OpenAI from "openai";
import { uiTexts } from "./ui-texts.mjs";

const dir = "src/lib/i18n/messages/";
const listFile = `${dir}en.json`;
const list = [...new Set([...JSON.parse(fs.readFileSync(listFile, "utf8")), ...uiTexts(".")])];
fs.writeFileSync(listFile, JSON.stringify(list, null, 1) + "\n");
const code = process.argv[2];
if (!code || code === "--list") process.exit();
if (!/^[a-z]{2,3}$/.test(code) || !process.env.OPENAI_API_KEY) throw new Error("Give a language code and set OPENAI_API_KEY.");

const file = `${dir}${code}.json`;
const done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
const marks = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
const missing = list.filter((k) => !done[k]);
const ai = new OpenAI();
const name = new Intl.DisplayNames("en", { type: "language" }).of(code);
for (let i = 0; i < missing.length; i += 40) {
  const part = missing.slice(i, i + 40);
  const res = await ai.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-6.2-sol", store: false, text: { format: { type: "json_object" } },
    instructions: `Translate interface texts of a friendly cooking app into ${name}. Use plain, natural wording and the same form of address as the examples. Keep {placeholders} and "PantryChef" unchanged. Never soften or drop anything about allergies, expired food or safety. Reply with JSON {"items": ["…"]} in the same order. Examples: ${JSON.stringify(Object.entries(done).slice(60, 90))}`,
    input: `JSON: ${JSON.stringify(part)}`,
  });
  const { items } = JSON.parse(res.output_text);
  if (items?.length !== part.length) { console.warn(`Skipped ${part.length} texts: the reply had a different length.`); continue; }
  part.forEach((k, n) => { if (typeof items[n] === "string" && marks(k) === marks(items[n])) done[k] = items[n]; else console.warn(`Skipped: ${k}`); });
  fs.writeFileSync(file, JSON.stringify(done, null, 1) + "\n");
}
console.log(`${name}: ${Object.keys(done).length} of ${list.length}. Ask a native speaker to read these before relying on them.`);

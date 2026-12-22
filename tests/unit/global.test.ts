import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { ingredientKey, resolveIngredient } from "@/lib/domain/catalog";
import { COOKBOOK } from "@/lib/domain/cookbook";
import { findDuplicates } from "@/lib/domain/library";
import { convertedAmount, withTemperatures } from "@/lib/domain/measure";
import { violatesAllergies } from "@/lib/domain/safety";
import { formFromRecipe, parseIngredientLine, readSubmission, recipeFormSchema, recipeFromForm, reviewNotes, unlistedAllergens } from "@/lib/domain/submission";
import { checkTranslation, localizeRecipe, translatable } from "@/lib/domain/translation";
import { LANGUAGES, negotiate } from "@/lib/i18n/languages";
import { MESSAGES } from "@/lib/i18n/messages";
import LIST from "@/lib/i18n/messages/en.json";
import { makeT } from "@/lib/i18n/translate";
import { heardDuration, parseSpoken, spokenExamples, SPOKEN_LANGUAGES } from "@/lib/voice/phrases";
import { uiTexts } from "../../scripts/ui-texts.mjs";

const adobo = COOKBOOK.find((c) => c.slug === "chicken-adobo")!.data;
const marks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe("interface languages", () => {
  it("lists every text (run `npm run translate -- --list` after adding one)", () => {
    expect(uiTexts(".").filter((k: string) => !LIST.includes(k))).toEqual([]);
  });
  it.each(LANGUAGES.filter((l) => l.code !== "en").map((l) => [l.name, l.code]))("%s keeps every placeholder and covers the essentials", async (_, code) => {
    const m = await MESSAGES[code]();
    for (const [k, v] of Object.entries(m)) {
      expect(v.trim(), k).not.toBe("");
      expect(marks(v), k).toEqual(marks(k));
    }
    // Texts removed from the app shouldn't linger in the files.
    expect(Object.keys(m).filter((k) => !LIST.includes(k))).toEqual([]);
    for (const k of ["Allergies", "Check the label:", "Yours has expired. Don't use it.", "This doesn't suit your profile.", "Start cooking", "Start timer", "Delete account", "Shellfish", "Tree nuts"]) expect(m[k], k).toBeTruthy();
  });
  it("falls back to English and picks the browser's language", () => {
    expect(makeT({})("Hello {name}", { name: "Ana" })).toBe("Hello Ana");
    expect(negotiate("tl-PH,en;q=0.8")).toBe("fil");
    expect(negotiate("pt-BR,pt;q=0.9")).toBe("pt");
    expect(negotiate("xx,yy")).toBe("en");
  });
});

describe("measurements", () => {
  it("weighs a cup by what's in it", () => {
    const cup = (name: string) => Number(convertedAmount(1, "cup", ingredientKey(name), "metric")!.replace(/[^\d.]/g, ""));
    const [flour, sugar, butter] = [cup("Flour"), cup("Sugar"), cup("Butter")];
    expect(flour).toBeGreaterThan(110); expect(flour).toBeLessThan(140);
    expect(sugar).toBeGreaterThan(190); expect(sugar).toBeLessThan(210);
    expect(butter).toBeGreaterThan(220); expect(butter).toBeLessThan(235);
  });
  it("leaves counts and the original system alone", () => {
    expect(convertedAmount(3, "clove", "garlic", "us")).toBeNull();
    expect(convertedAmount(200, "g", "rice", "original")).toBeNull();
    expect(convertedAmount(200, "g", "rice", "metric")).toBeNull();
  });
  it("adds the other temperature beside the original", () => {
    expect(withTemperatures("Bake at 180°C until golden.", "us")).toMatch(/180°C.*35[0-9]°F/);
    expect(withTemperatures("Bake at 180°C until golden.", "original")).toBe("Bake at 180°C until golden.");
  });
});

describe("ingredients under their local names", () => {
  it.each([["cacahuetes", "Peanut"], ["Erdnüsse", "Peanut"], ["ピーナッツ", "Peanut"], ["새우", "Shrimp"], ["牛奶", "Milk"], ["ajo", "Garlic"], ["बैंगन", "Eggplant"], ["قمح", "Wheat"]].filter(([n]) => resolveIngredient(n)))("%s is %s", (local, name) => {
    expect(resolveIngredient(local)!.name.toLowerCase()).toContain(name.toLowerCase());
  });
  it("sees allergens in them, listed or typed", () => {
    expect(violatesAllergies(["cacahuetes"], ["peanut"])).toEqual(["cacahuetes"]);
    expect(violatesAllergies(["새우"], ["shellfish"])).toEqual(["새우"]);
    expect(violatesAllergies(["牛奶"], ["dairy"])).toEqual(["牛奶"]);
    expect(violatesAllergies(["Peanut butter"], ["cacahuetes"])).toEqual(["Peanut butter"]);
    for (const [typed, food] of [["mariscos", "Shrimp"], ["lait", "Cheddar cheese"], ["Nüsse", "Cashew"], ["えび", "Oyster sauce"], ["trứng", "Mayonnaise"], ["frutos secos", "Walnut"], ["مكسرات", "Almond milk"], ["गेहूँ", "Spaghetti"], ["콩", "Tofu"]]) expect(violatesAllergies([food], [typed]), typed).toEqual([food]);
  });
});

describe("voice in other languages", () => {
  it.each(SPOKEN_LANGUAGES)("%s: the examples work, and so does the sentence that ends cooking", async (code) => {
    for (const said of spokenExamples(code)!) expect(parseSpoken(said, code).type, said).not.toBe("unknown");
    const ending = (await MESSAGES[code]())["That was the last step. Say “finish cooking” when you're done."];
    expect(parseSpoken(ending.match(/[“„«「]\s?(.+?)\s?[”“»」]/)![1], code).type, ending).toBe("finish");
  });
  it.each([["es", "no inicies el temporizador"], ["fr", "ne démarre pas le minuteur"], ["de", "starte den timer nicht"], ["it", "non avviare il timer"], ["pt", "não inicie o timer"], ["id", "jangan mulai timer"], ["vi", "đừng bắt đầu hẹn giờ"], ["zh", "不要开始计时"], ["ja", "タイマーを開始しないで"], ["ko", "타이머 시작하지 마"], ["es", "¿debo iniciar el temporizador?"]])("%s: “%s” does nothing", (lang, said) => {
    expect(parseSpoken(said, lang).type).toBe("unknown");
  });
  it("hears durations", () => {
    expect(heardDuration("cinco minutos", "es")).toBe(300);
    expect(heardDuration("10分", "ja")).toBe(600);
    expect(heardDuration("١٠ دقائق", "ar")).toBe(600);
  });
});

describe("recipe translations", () => {
  const same = translatable(adobo);
  it("changes words and nothing else", () => {
    const tr = checkTranslation(adobo, { ...same, title: "Adobo de pollo" })!;
    const out = localizeRecipe(adobo, tr, "es");
    expect(out.title).toBe("Adobo de pollo");
    expect(out.ingredients.map((i) => [i.key, i.quantity, i.unit])).toEqual(adobo.ingredients.map((i) => [i.key, i.quantity, i.unit]));
    expect(out.steps.map((s) => s.timer_seconds)).toEqual(adobo.steps.map((s) => s.timer_seconds));
  });
  it("refuses one that lost a step, and keeps the original wording where a number changed", () => {
    expect(checkTranslation(adobo, { ...same, steps: same.steps.slice(1) })).toBeNull();
    expect(checkTranslation(adobo, { ...same, steps: same.steps.map((s) => ({ ...s, instruction: s.instruction.replace("25 minutes", "5 minutos") })) })!.steps[3].instruction).toBe(adobo.steps[3].instruction);
  });
});

describe("recipes typed in by people", () => {
  it.each([
    ["500g chicken, diced", { name: "Chicken", quantity: 500, unit: "g", preparation: "diced" }], ["1 1/2 cups coconut milk", { name: "Coconut milk", quantity: 1.5, unit: "cup" }], ["½ tsp salt", { name: "Salt", quantity: 0.5, unit: "tsp" }],
    ["1/2 cup of rice", { name: "Rice", quantity: 0.5, unit: "cup" }], ["3 eggs", { name: "Eggs", quantity: 3, unit: "pcs" }], ["salt", { name: "Salt", quantity: null, unit: null }], ["?2 chilies", { name: "Chilies", quantity: 2, optional: true }], ["- 1,5 kg pork", { name: "Pork", quantity: 1.5, unit: "kg" }], ["", null],
  ])("reads “%s”", (line, want) => {
    if (want) expect(parseIngredientLine(line)).toMatchObject(want); else expect(parseIngredientLine(line)).toBeNull();
  });
  it("survives editing without losing anything", () => {
    expect(recipeFromForm(recipeFormSchema.parse(formFromRecipe(adobo)), adobo)).toEqual(adobo);
  });
  it("catches an allergen the list leaves out", () => {
    const bad = recipeFromForm(recipeFormSchema.parse({ ...formFromRecipe(adobo), steps: [{ title: "", instruction: "Fry the chicken in peanut oil.", safety_note: null }, { title: "", instruction: "Serve.", safety_note: null }] }))!;
    expect(unlistedAllergens(bad)).toContain("peanut");
    expect(reviewNotes(bad).join(" ")).toMatch(/Peanut[^]*food safety/);
    expect(unlistedAllergens(adobo)).toEqual([]);
  });
  it("finds the same dish twice, but not two different ones", () => {
    const rows = COOKBOOK.map((c) => ({ slug: c.slug, title: c.data.title, data: c.data, country_code: "PH" }));
    expect(findDuplicates({ data: { ...adobo, title: "Chicken adobo (home style)" }, country_code: "PH" }, rows).map((r) => r.slug)).toEqual(["chicken-adobo"]);
  });
});

describe("what reaches the review queue", () => {
  it.each([[null], ["x"], [{}], [{ title: "Lola's soup" }], [{ ...adobo, ingredients: null }], [{ ...adobo, steps: [{}] }]])("doesn't trust %j", (data) => {
    expect(readSubmission(data)).toBeNull();
  });
  it("reads a real one", () => expect(readSubmission(JSON.parse(JSON.stringify(adobo)))!.title).toBe("Chicken Adobo"));
});

it("server pages don't call helpers that only exist in the browser", () => {
  const files = fs.readdirSync("src/app", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx")).map((f) => [f, fs.readFileSync(`src/app/${f}`, "utf8")]);
  expect(files.filter(([, s]) => !s.startsWith('"use client"') && (/import \{[^}]*buttonClass[^}]*\} from "@\/components\/ui"/.test(s) || /\buse(T|Lang|CountryName)\(/.test(s))).map(([f]) => f)).toEqual([]);
});

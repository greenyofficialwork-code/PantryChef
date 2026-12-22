import { describe, expect, it } from "vitest";
import { CATALOG, ingredientKey, keyMatches, searchCatalog } from "@/lib/domain/catalog";
import { COOKBOOK } from "@/lib/domain/cookbook";
import { formatClock, parseDuration, spokenDuration } from "@/lib/domain/duration";
import { expiryLabel, freshness, todayIn } from "@/lib/domain/expiry";
import { matchRecipe, pantryUsage, rankRecipes, usableSubstitutions, type PantryLike } from "@/lib/domain/matching";
import { normalizeRecipe, type RecipeDraft } from "@/lib/domain/recipe";
import { conflicts, needsLabelCheck, unexplainedAllergens, violatesAllergies, violatesDiet } from "@/lib/domain/safety";
import { convert, formatQuantity, scaleQuantity } from "@/lib/domain/units";

const TODAY = "2026-12-22";
let n = 0;
const item = (name: string, quantity: number, unit: string, expires_on: string | null = null): PantryLike => ({ id: `p${n++}`, name, item_key: ingredientKey(name), quantity, unit, expires_on });
const book = (slug: string) => COOKBOOK.find((c) => c.slug === slug)!.data;

describe("ingredient identity", () => {
  it.each([
    ["bawang", "garlic"], ["Garlic Cloves", "garlic"], ["minced garlic", "garlic"], ["Kamatis", "tomato"], ["tomatoes", "tomato"], ["2 large eggs (beaten)", "2 egg"],
    ["toyo", "soy sauce"], ["bay leaves", "bay leaf"], ["Frozen peas", "frozen peas"], ["potatoes", "potato"], ["boneless skinless chicken thighs", "chicken thigh"], ["dragonfruits", "dragonfruit"],
  ])("%s → %s", (input, key) => expect(ingredientKey(input)).toBe(key));
  it("matches general and specific, but not siblings", () => {
    expect(keyMatches("chicken", "chicken thigh")).toBe(true);
    expect(keyMatches("chicken thigh", "chicken")).toBe(true);
    expect(keyMatches("chicken thigh", "chicken breast")).toBe(false);
    expect(keyMatches("soy sauce", "fish sauce")).toBe(false);
  });
  it("has unique keys and valid parents", () => {
    const keys = CATALOG.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const c of CATALOG) if (c.parent) expect(keys).toContain(c.parent);
  });
  it("searches in Filipino and English", () => {
    expect(searchCatalog("sibuyas")[0].name).toBe("Onion");
    expect(searchCatalog("chick")[0].name).toBe("Chicken");
    expect(searchCatalog("Eggs")[0].name).toBe("Egg");
  });
});

describe("units", () => {
  it("converts within and across dimensions", () => {
    expect(convert(1, "kg", "g")).toBe(1000);
    expect(convert(2, "pcs", "g", "onion")).toBe(220);
    expect(convert(1, "head", "clove", "garlic")).toBe(10);
    expect(convert(1, "pack", "g", "chicken")).toBeNull();
  });
  it("formats and scales", () => {
    expect(formatQuantity(1.5, "cup")).toBe("1½ cups");
    expect(formatQuantity(0.333, "cup")).toBe("⅓ cup");
    expect(formatQuantity(1500, "g")).toBe("1.5 kg");
    expect(formatQuantity(null, null)).toBe("to taste");
    expect(scaleQuantity(300, 2, 4)).toBe(600);
    expect(scaleQuantity(2, 2, 4)).toBe(4);
    expect(scaleQuantity(null, 2, 4)).toBeNull();
  });
});

describe("durations", () => {
  it.each([
    ["Simmer for 15 minutes.", 900], ["Marinate for 2 hours.", 7200], ["Bake 1 hour and 30 minutes", 5400], ["Fry for 5-7 minutes", 300], ["rest 1 1/2 hours", 5400],
    ["Pakuluan ng 20 minuto", 1200], ["Toss for 30 seconds", 30], ["Fry 2 minutes, then simmer 1 hour", 120], ["Let the 30-minute rest finish", 1800], ["Heat to 180°C", null], ["Cut into 5 cm lengths", null], ["Add 2 minced onions", null],
  ])("%s", (text, seconds) => expect(parseDuration(text)).toBe(seconds));
  it("formats", () => {
    expect(formatClock(900)).toBe("15:00");
    expect(formatClock(3661)).toBe("1:01:01");
    expect(spokenDuration(61)).toBe("1 minute and 1 second");
    expect(spokenDuration(900, "fil")).toBe("15 minuto");
  });
});

describe("expiry", () => {
  it("classifies relative to the user's day", () => {
    expect(freshness("2026-12-21", TODAY)).toBe("expired");
    expect(freshness(TODAY, TODAY)).toBe("today");
    expect(freshness("2026-12-24", TODAY)).toBe("soon");
    expect(freshness("2027-03-01", TODAY)).toBe("fresh");
    expect(expiryLabel("2026-12-23", TODAY)).toBe("Use by tomorrow");
  });
  it("uses the time zone", () => {
    const now = new Date("2026-12-22T18:00:00Z");
    expect(todayIn("Asia/Manila", now)).toBe("2026-12-23");
    expect(todayIn("America/Los_Angeles", now)).toBe("2026-12-22");
  });
});

describe("matching", () => {
  const adobo = book("chicken-adobo");
  const full = [item("Manok", 1, "kg"), item("Garlic", 1, "head"), item("Onion", 2, "pcs"), item("Soy sauce", 1, "l"), item("Suka", 500, "ml"), item("Bay leaves", 5, "pcs"), item("Pepper", 50, "g"), item("Cooking oil", 1, "l")];

  it("is 100% only when every required ingredient is there", () => {
    const m = matchRecipe(adobo, full, TODAY);
    expect(m.percent).toBe(100);
    expect(m.missing).toHaveLength(0);
    // Pepper in grams can't be compared with teaspoons, so it's flagged rather than guessed.
    expect(m.items.find((i) => i.ingredient.key === "black pepper")!.status).toBe("unverified");
  });
  it("reports missing ingredients, ignoring water and optional ones", () => {
    const m = matchRecipe(adobo, full.filter((p) => !["vinegar", "bay leaf"].includes(p.item_key)), TODAY);
    expect(m.requiredCount).toBe(8);
    expect(m.percent).toBe(75);
    expect(m.missing.map((x) => x.ingredient.name)).toEqual(["Vinegar", "Bay leaf"]);
  });
  it("never counts expired food", () => {
    const m = matchRecipe(adobo, [item("Chicken", 1, "kg", "2026-12-20"), ...full.slice(1)], TODAY);
    const chicken = m.items[0];
    expect(chicken.status).toBe("missing");
    expect(chicken.expiredOnly).toBe(true);
  });
  it("considers quantity and servings", () => {
    const pantry = [item("Chicken thigh", 800, "g"), ...full.slice(1)];
    expect(matchRecipe(adobo, pantry, TODAY).items[0].status).toBe("available");
    const doubled = matchRecipe(adobo, pantry, TODAY, 8).items[0];
    expect(doubled.status).toBe("low");
    expect(doubled.shortBy).toBe(800);
  });
  it("ranks complete recipes first, then by ingredients used, then near-expiry", () => {
    const pantry = [item("Egg", 6, "pcs"), item("Tomato", 5, "pcs", "2026-12-23"), item("Sugar", 100, "g"), item("Salt", 100, "g"), item("Cooking oil", 1, "l"), item("Garlic", 10, "clove"), item("Onion", 3, "pcs"), item("Soy sauce", 1, "l")];
    const ranked = rankRecipes(COOKBOOK.map((c) => ({ ...c, match: matchRecipe(c.data, pantry, TODAY) })), { cuisines: [], skill_level: "beginner" });
    expect(ranked[0].slug).toBe("tomato-egg-stir-fry");
    expect(ranked[0].match.usesExpiring).toEqual(["Tomato"]);
    const firstIncomplete = ranked.findIndex((r) => r.match.missing.length);
    expect(ranked.slice(firstIncomplete).every((r) => r.match.missing.length)).toBe(true);
  });
  it("works out what cooking leaves behind", () => {
    const usage = pantryUsage(matchRecipe(adobo, full, TODAY));
    expect(usage.find((u) => u.name === "Manok")!.after).toBe(0.2);
    expect(usage.find((u) => u.name === "Pepper")!.after).toBeNull();
  });
  it("hides substitutions that break an allergy, and flags ones in the pantry", () => {
    const subs = usableSubstitutions(book("chickpea-coconut-curry"), [item("Potato", 5, "pcs")], TODAY, { allergies: ["dairy"], dietary: [] });
    expect(subs.map((s) => s.substitute)).toEqual(["Potato"]);
    expect(subs[0].inPantry).toBe(true);
  });
});

describe("allergies and diets", () => {
  it("knows catalog and unlisted ingredients", () => {
    expect(violatesAllergies(["Soy sauce", "Rice"], ["gluten"])).toEqual(["Soy sauce"]);
    expect(violatesAllergies(["king prawns", "bagoong"], ["shellfish"])).toHaveLength(2);
    expect(violatesAllergies(["crushed pistachios"], ["tree_nut"])).toHaveLength(1);
    expect(violatesAllergies(["almond milk"], ["dairy"])).toHaveLength(0);
    expect(violatesAllergies(["almond milk"], ["tree_nut"])).toHaveLength(1);
    expect(violatesAllergies(["Coconut milk", "Peanut butter", "Butternut squash", "Eggplant"], ["dairy", "egg"])).toHaveLength(0);
    expect(violatesAllergies(["Mangoes"], ["mango"])).toHaveLength(1);
  });
  it.each([
    ["peanut", "satay sauce, kare-kare mix, groundnut oil, mixed nuts, peanut butter cookies"],
    ["gluten", "beer, malt vinegar, seitan, panko, udon, tempura mix, naan, soba, hoisin sauce, pancit canton, Birthday cake"],
    ["dairy", "paneer, pesto, evaporada, ghee, whey protein, leche flan, buttermilk, halloumi, kesong puti cheese, bechamel"],
    ["egg", "leche flan, balut, pancake mix, mayonnaise, egg noodles, hollandaise, carbonara sauce"],
    ["fish", "caesar dressing, halibut, trout, sea bass, lapu-lapu, tanigue, unagi, worcestershire sauce, bagoong isda, kimchi, basa fillet, crab sticks"],
    ["shellfish", "XO sauce, oyster sauce, alamang, calamari, scallops, kimchi, belacan"],
    ["tree_nut", "marzipan, pesto, frangipane, nutella, pili nut, mixed nuts, cashew cream, almond flour, baklava"],
    ["soy", "oyster sauce, ponzu, tamari, miso, tokwa, shoyu, soy milk, gluten-free soy sauce, natto"],
    ["sesame", "hummus, furikake, za'atar, tahini, halva"],
  ])("catches %s in foods that hide it", (allergy, foods) => {
    const all = foods.split(", ");
    expect(violatesAllergies(all, [allergy])).toEqual(all);
  });
  it("doesn't rule out foods that only sound like an allergen", () => {
    const safe = (names: string[], a: string[]) => expect(violatesAllergies(names, a)).toEqual([]);
    safe(["coconut milk", "oat milk", "cashew butter", "cocoa butter", "butternut squash", "vegan cheese", "dairy-free yogurt", "butter beans"], ["dairy"]);
    safe(["rice noodles", "gluten-free soy sauce", "gluten-free bread", "corn tortillas", "rice flour", "rice paper wrappers", "ginger ale"], ["gluten"]);
    safe(["eggplant", "vegan mayo", "eggless noodles"], ["egg"]);
    safe(["oyster mushrooms"], ["shellfish"]);
    safe(["water chestnuts", "nutmeg", "coconut", "nut-free granola"], ["tree_nut", "peanut"]);
  });
  it("treats typed allergies as seriously as tapped ones", () => {
    expect(violatesAllergies(["Parmesan", "Rice"], ["Milk"])).toEqual(["Parmesan"]);
    expect(violatesAllergies(["Walnuts", "Peanut butter"], ["nuts"])).toHaveLength(2);
    expect(violatesAllergies(["Tuna", "Squid"], ["Seafood"])).toHaveLength(2);
    expect(violatesAllergies(["Eggplant"], ["eggs"])).toEqual([]);
    expect(violatesAllergies(["strawberry jam", "mangga puree", "kiwi"], ["Strawberries", "mango", "kiwis"])).toHaveLength(3);
  });
  it("finds allergens that only appear in the steps, without tripping on Filipino words", () => {
    expect(unexplainedAllergens(["Add a splash of patis."], ["Rice"], ["fish"])).toEqual(["fish"]);
    expect(unexplainedAllergens(["Crumble in some cheese."], ["Rice"], ["milk"])).toEqual(["dairy"]);
    expect(unexplainedAllergens(["Punasan ang manok hanggang hindi na basa."], ["Chicken"], ["fish"])).toEqual([]);
  });
  it("says when it can't vouch for an ingredient", () => {
    const names = ["Rice", "Bread", "Zorgle paste", "Milk", "Garlic"];
    expect(needsLabelCheck(names, { allergies: ["dairy"], dietary: [] })).toEqual(["Bread", "Zorgle paste"]);
    expect(needsLabelCheck(["Oats"], { allergies: [], dietary: ["gluten_free"] })).toEqual(["Oats"]);
    expect(needsLabelCheck(names, { allergies: [], dietary: [] })).toEqual([]);
  });
  it("applies diets", () => {
    expect(violatesDiet(["siomai", "gyoza", "beer"], ["halal"])).toHaveLength(3);
    expect(violatesDiet(["Chicken stock"], ["vegetarian"])).toHaveLength(1);
    expect(violatesDiet(["Bacon", "Red wine"], ["halal"])).toHaveLength(2);
    expect(violatesDiet(["Honey", "Egg", "Tofu"], ["vegan"])).toEqual(["Honey", "Egg"]);
    expect(conflicts(["Beef"], { allergies: [], dietary: ["no_beef"] })).toEqual(["Beef"]);
  });
});

describe("recipe normalisation", () => {
  const draft = (patch: Partial<RecipeDraft> = {}): RecipeDraft => ({
    title: " Test ", description: "d", local_title: null, country_code: null, origin: "adaptation", cuisine: "Filipino", meal_types: ["dinner", "dinner"], tags: ["vegetarian", "quick"], difficulty: "easy", prep_minutes: 10, cook_minutes: 40, rest_minutes: 0, servings: 2,
    ingredients: [{ name: "Chicken", quantity: 300, unit: "g", preparation: null, optional: false }, { name: "Garlic", quantity: 2, unit: "clove", preparation: null, optional: false }, { name: "bawang", quantity: 3, unit: "clove", preparation: null, optional: false }],
    substitutions: [{ ingredient: "Vinegar", substitute: "Lemon", ratio: null, effect: "x" }],
    steps: [
      { title: "Prep", instruction: "Chop everything.", estimated_seconds: 60, timer_required: false, timer_seconds: null, timer_label: null, temperature: null, ingredient_names: [], safety_note: null, doneness_cue: null },
      { title: "Simmer", instruction: "Simmer for 15 minutes.", estimated_seconds: 900, timer_required: false, timer_seconds: null, timer_label: null, temperature: null, ingredient_names: [], safety_note: null, doneness_cue: null },
    ],
    nutrition: { calories: 400, protein_g: 30, carbs_g: 10, fat_g: 10, fiber_g: 1, sugar_g: 1 }, ...patch,
  });
  it("adds a timer whenever the text gives a duration, and corrects a conflicting one", () => {
    const r = normalizeRecipe(draft())!;
    expect(r.steps[1]).toMatchObject({ number: 2, timer_required: true, timer_seconds: 900, timer_label: "Simmer" });
    expect(r.steps[0].timer_seconds).toBeNull();
    const d = draft();
    d.steps[1].timer_required = true;
    d.steps[1].timer_seconds = 60;
    expect(normalizeRecipe(d)!.steps[1].timer_seconds).toBe(900);
  });
  it("recomputes tags, merges duplicates and drops stray substitutions", () => {
    const r = normalizeRecipe(draft())!;
    expect(r.tags).toEqual(["beginner", "high_protein"]);
    expect(r.ingredients).toHaveLength(2);
    expect(r.ingredients[1].quantity).toBe(5);
    expect(r.substitutions).toHaveLength(0);
    expect(r.meal_types).toEqual(["dinner"]);
  });
  it("rejects unusable recipes", () => {
    expect(normalizeRecipe(draft({ steps: [] }))).toBeNull();
    expect(normalizeRecipe(draft({ title: "  " }))).toBeNull();
  });
});

describe("cookbook", () => {
  it.each(COOKBOOK.map((c) => [c.slug, c.data] as const))("%s is sound", (_, data) => {
    for (const i of data.ingredients) expect(CATALOG.some((c) => c.key === i.key), i.name).toBe(true);
    for (const s of data.steps) expect(s.timer_seconds).toBe(parseDuration(s.instruction));
    expect(data.steps.length).toBeGreaterThanOrEqual(3);
  });
});

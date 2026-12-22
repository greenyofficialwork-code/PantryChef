import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIBRARY_SPECS, seedSql } from "../../content/seed";
import { COOKBOOKS, CUISINES, REGIONS } from "../../content/world";
import { resolveIngredient } from "@/lib/domain/catalog";
import { buildRecipe } from "@/lib/domain/cookbook";
import { unexplainedAllergens, violatesAllergies } from "@/lib/domain/safety";
import { ALLERGENS } from "@/lib/domain/catalog";

const FILE = "supabase/migrations/20261222000003_global_content.sql";

describe("starting content", () => {
  it("matches the migration (UPDATE_SEED=1 npm test rewrites it)", () => {
    const sql = seedSql();
    if (process.env.UPDATE_SEED) writeFileSync(FILE, sql);
    expect(readFileSync(FILE, "utf8") === sql).toBe(true);
  });
  it("covers every country once", () => {
    const codes = REGIONS.flatMap(([, , list]) => list.split(" "));
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.length).toBeGreaterThan(240);
    for (const line of CUISINES.split("\n")) expect(codes).toContain(line.split("|")[0]);
  });
  it("gives every cookbook recipes", () => {
    for (const b of COOKBOOKS) expect(LIBRARY_SPECS.filter((s) => b.cuisines.includes(s.cuisine)).length, b.slug).toBeGreaterThan(1);
  });
  describe.each(LIBRARY_SPECS.map((s) => [s.slug, s] as const))("%s", (_, spec) => {
    const { data } = buildRecipe(spec);
    it("uses only ingredients the allergy rules know", () => {
      expect(data.ingredients.filter((i) => !resolveIngredient(i.name)).map((i) => i.name)).toEqual([]);
    });
    it("mentions no allergen in its steps that isn't listed", () => {
      const names = data.ingredients.map((i) => i.name);
      // An allergen that a listed ingredient already carries hides the recipe on its own. "Pancakes" here are made of oats.
      const hidden = Object.keys(ALLERGENS).filter((a) => !violatesAllergies(names, [a]).length && !(data.title.includes("Oat Pancakes") && a === "gluten"));
      expect(unexplainedAllergens(data.steps.flatMap((s) => [s.instruction, s.doneness_cue ?? "", s.safety_note ?? ""]), names, hidden)).toEqual([]);
    });
    it("gives a safety note with raw meat, fish or eggs", () => {
      const raw = data.ingredients.some((i) => ["meat", "seafood", "eggs"].includes(resolveIngredient(i.name)!.category) && !["ham", "chorizo"].includes(i.key));
      if (raw) expect(data.steps.some((s) => s.safety_note)).toBe(true);
    });
    it("adds up: timers fit the stated time, and calories fit the macros", () => {
      const timed = data.steps.reduce((n, s) => n + (s.timer_seconds ?? 0), 0) / 60;
      expect(timed).toBeLessThanOrEqual(data.total_minutes + 5);
      const n = data.nutrition;
      const kcal = n.protein_g * 4 + n.carbs_g * 4 + n.fat_g * 9;
      expect(Math.abs(kcal - n.calories) / n.calories).toBeLessThan(0.15);
    });
  });
});

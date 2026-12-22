import { expect, test } from "@playwright/test";
import { addIngredient, manilaDate, openRecipe, signUp } from "./helpers";

test("What Can I Cook Today: ranked, allergy-safe, photographed and saved @desktop", async ({ page, request }) => {
  await signUp(page);
  await page.getByRole("button", { name: "Peanut", exact: true }).click();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await page.goto("/pantry");
  await addIngredient(page, "Chicken", "1", "kg", manilaDate(1));
  await addIngredient(page, "Garlic", "10", "clove");
  await addIngredient(page, "Rice", "2", "kg");
  await addIngredient(page, "Zzexpired milk", "1", "l", manilaDate(-2));
  await page.goto("/");
  await page.getByRole("button", { name: "Skip tour" }).click();
  await page.getByRole("link", { name: "What Can I Cook Today?" }).click();

  const made = page.locator("section", { has: page.getByRole("heading", { name: "Made for your kitchen" }) });
  await expect(made.getByRole("article")).toHaveCount(2);
  // The mock listed the incomplete recipe first and slipped in a peanut dish.
  await expect(made.getByRole("article").nth(0)).toContainText("Garlic Chicken Rice");
  await expect(made.getByRole("article").nth(0)).toContainText("100%");
  await expect(made.getByRole("article").nth(0)).toContainText("Uses up your chicken");
  await expect(made.getByRole("article").nth(1)).toContainText("66%");
  await expect(made.getByRole("article").nth(1)).toContainText("Still need Vinegar");
  await expect(page.getByText("Peanut Noodles")).toHaveCount(0);
  await expect(made.locator("img")).toHaveCount(0); // Photos cost money: none until asked for.

  const sent = (await (await request.get("http://127.0.0.1:4010/requests")).json()) as { name: string; strict: boolean; store: boolean; input: string }[];
  const mine = sent.filter((s) => s.name === "recipes" && s.input.includes("Zzexpired") === false && s.input.includes("Peanut") && s.input.includes("Chicken: 1 kg (USE SOON"));
  expect(mine.length).toBeGreaterThan(0);
  expect(mine[0]).toMatchObject({ strict: true, store: false });
  expect(sent.some((s) => s.input.includes("Zzexpired"))).toBe(false);

  await page.goto("/favorites?tab=generated");
  await expect(page.getByRole("article")).toHaveCount(2);
  await page.getByRole("link", { name: "Garlic Chicken Rice" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Garlic Chicken Rice" })).toBeVisible();
  await expect(page.locator("article img")).toHaveCount(0);
  await page.getByRole("button", { name: "Create a photo" }).click();
  await expect(page.locator("article img").first()).toHaveAttribute("src", /token=/);
});

test("allergens hide suggestions, even optional ones, and mark recipes already saved", async ({ page }) => {
  await signUp(page);
  await openRecipe(page, "Spaghetti Aglio e Olio");
  await page.getByRole("button", { name: "Save to favorites" }).click();
  await page.goto("/profile");
  await page.getByRole("button", { name: "Dairy", exact: true }).click();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await page.goto("/discover");
  await expect(page.getByRole("button", { name: "Chicken Adobo" })).toBeVisible();
  await expect(page.getByText("Spaghetti Aglio e Olio")).toHaveCount(0);
  await page.goto("/favorites");
  await expect(page.getByText("Not for you: contains Parmesan.")).toBeVisible();
});

test("servings scale every ingredient; missing items flow through shopping to the pantry", async ({ page }) => {
  await signUp(page);
  await page.goto("/pantry");
  await addIngredient(page, "Chicken thigh", "800", "g");
  await openRecipe(page, "Chicken Adobo");
  const chicken = page.locator("li[data-status]").filter({ hasText: "Chicken thigh" });
  await expect(chicken).toHaveAttribute("data-status", "available");
  await expect(page.locator("li[data-status]").filter({ hasText: "Vinegar" })).toContainText("4 tbsp");
  await expect(page.getByText("Brighter and fruitier", { exact: false })).toBeVisible();
  await expect(page.getByText("Soy sauce: no good substitute")).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "More servings" }).click();
  await expect(chicken).toContainText("1.6 kg");
  await expect(chicken).toContainText("You need 800 g more");
  await expect(page.locator("li[data-status]").filter({ hasText: "Vinegar" })).toContainText("8 tbsp");
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Fewer servings" }).click();

  const add = page.getByRole("button", { name: /Add 7 missing to shopping list/ });
  await add.click();
  await expect(page.getByText("7 items added")).toBeVisible();
  await expect(add).toBeEnabled();
  await add.click();
  await page.goto("/shopping");
  const vinegar = page.getByRole("listitem").filter({ hasText: "Vinegar" });
  await expect(vinegar).toContainText("4 tbsp"); // adding twice didn't double it
  await vinegar.getByRole("checkbox").check();
  await expect(page.getByRole("heading", { name: "In your basket" })).toBeVisible();
  await page.getByRole("button", { name: "Move to pantry" }).click();
  await page.getByRole("spinbutton", { name: "Amount of Vinegar" }).fill("500");
  await page.getByLabel("Unit for Vinegar").selectOption("ml");
  await page.getByRole("dialog").getByRole("button", { name: "Add to pantry" }).click();
  await expect(page.getByText("Your pantry is up to date.")).toBeVisible();
  await expect(vinegar).toHaveCount(0);
  await page.goto("/pantry");
  await expect(page.getByRole("listitem").filter({ hasText: "Vinegar" })).toContainText("500 ml");
});

test("shopping list: add, edit and remove by hand", async ({ page }) => {
  await signUp(page);
  await page.goto("/shopping");
  await page.getByLabel("Item to buy").fill("Eggs");
  await page.getByLabel("Amount", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const eggs = page.getByRole("listitem").filter({ hasText: "Eggs" });
  await expect(eggs).toContainText("12 pcs");
  await eggs.getByRole("button", { name: "Change amount of Eggs" }).click();
  await page.getByRole("dialog").getByLabel("Amount").fill("30");
  await page.getByRole("button", { name: "Save amount" }).click();
  await expect(eggs).toContainText("30 pcs");
  await eggs.getByRole("button", { name: "Remove Eggs" }).click();
  await expect(page.getByText("Nothing to buy")).toBeVisible();
});

test("filters, favorites, collections, rating and notes", async ({ page }) => {
  await signUp(page);
  await page.goto("/discover");
  await page.getByRole("button", { name: "Korean", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await page.getByRole("button", { name: "Quick", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await openRecipe(page, "Kimchi Fried Rice");
  await page.getByRole("button", { name: "Save to favorites" }).click();
  await page.getByRole("button", { name: "Add to a collection" }).click();
  await page.getByLabel("New collection name").fill("Weeknights");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByLabel("Weeknights")).toBeChecked();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "4 stars" }).click();
  await page.getByLabel("Personal notes").fill("Extra kimchi juice");
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(page.getByText("Notes saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Personal notes")).toHaveValue("Extra kimchi juice");
  await expect(page.getByRole("button", { name: "4 stars" })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/favorites");
  await expect(page.getByRole("article")).toContainText("Kimchi Fried Rice");
  await page.goto("/favorites?tab=collections");
  await expect(page.getByRole("heading", { name: "Weeknights" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.goto("/favorites?tab=viewed");
  await expect(page.getByRole("article")).toContainText("Kimchi Fried Rice");
});

test("assistant streams answers, remembers them, and turns one into a recipe", async ({ page }) => {
  await signUp(page);
  await page.goto("/assistant");
  await page.getByRole("textbox", { name: "Your question" }).fill("What should I cook?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("about forty minutes.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("about forty minutes.")).toBeVisible();
  await page.getByRole("button", { name: "Turn this into a recipe" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Assistant Tinola" })).toBeVisible();
});

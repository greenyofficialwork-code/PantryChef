import { expect, test } from "@playwright/test";
import { addIngredient, manilaDate, signUp } from "./helpers";

test("add, merge duplicates, edit, change amount, delete @desktop", async ({ page }) => {
  await signUp(page);
  await page.goto("/pantry");
  await addIngredient(page, "Garlic", "4", "clove");
  // The Filipino name is the same ingredient, so it tops up rather than duplicating.
  await addIngredient(page, "bawang", "1", "head");
  const row = page.getByRole("listitem").filter({ hasText: "Garlic" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("14 cloves");

  await row.getByRole("button", { name: "Change amount of Garlic" }).click();
  await page.getByLabel("Amount of Garlic in clove").fill("9");
  await page.keyboard.press("Enter");
  await expect(row).toContainText("9 cloves");

  await row.getByRole("button", { name: "Edit Garlic" }).click();
  await page.getByLabel("Notes (optional)").fill("from the market");
  await page.getByLabel("Expiration date").fill(manilaDate(2));
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(row).toContainText("2 days left");
  await page.reload();
  await expect(row).toContainText("from the market");

  await row.getByRole("button", { name: "Remove Garlic" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Let's see what you have")).toBeVisible();
});

test("suggestions fill in category and unit; expiry filters and warnings work", async ({ page }) => {
  await signUp(page);
  await page.goto("/pantry");
  await page.getByRole("button", { name: "Add an ingredient" }).click();
  await page.getByRole("combobox", { name: "Ingredient" }).fill("sibu");
  await page.getByRole("option", { name: /Onion/ }).first().click();
  await expect(page.getByLabel("Category")).toHaveValue("vegetables");
  await page.getByRole("button", { name: "Add to pantry" }).click();
  await addIngredient(page, "Milk", "500", "ml", manilaDate(-1));
  await addIngredient(page, "Spinach", "200", "g", manilaDate(1));
  await expect(page.getByText("Milk has expired.")).toBeVisible();
  await page.getByRole("button", { name: /^Expiring this week/ }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Spinach" })).toContainText("Use by tomorrow");
  await expect(page.getByRole("listitem").filter({ hasText: "Onion" })).toHaveCount(0);
  await page.goto("/");
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByText("Expired yesterday")).toBeVisible();
  await page.goto("/pantry");
  await page.getByRole("button", { name: "Clear expired" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Milk has expired.")).toBeHidden();
});

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
test("photo scan asks for confirmation and leaves doubtful items out", async ({ page }) => {
  await signUp(page);
  await page.goto("/pantry");
  await page.getByRole("button", { name: "Scan a photo" }).first().click();
  await page.getByLabel(/Take or choose a photo/).setInputFiles({ name: "fridge.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByLabel("Add Garlic")).toBeChecked();
  await expect(page.getByLabel("Add Mystery jar")).not.toBeChecked();
  await page.getByRole("button", { name: "Add 1 to pantry" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Garlic" })).toContainText("6 cloves");
  await expect(page.getByText("Mystery jar")).toHaveCount(0);
});

test("ingredient photos upload privately", async ({ page }) => {
  await signUp(page);
  await page.goto("/pantry");
  await page.getByRole("button", { name: "Add an ingredient" }).click();
  await page.getByRole("combobox", { name: "Ingredient" }).fill("Mango");
  await page.getByLabel(/Add a photo/).setInputFiles({ name: "m.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Add to pantry" }).click();
  const img = page.getByRole("listitem").filter({ hasText: "Mango" }).locator("img");
  await expect(img).toHaveAttribute("src", /token=/);
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

import { expect, test } from "@playwright/test";
import { openRecipe, signUp } from "./helpers";

test("a new user is walked from sign-up to their pantry, once, and can replay it", async ({ page }) => {
  await signUp(page);
  await page.getByRole("button", { name: "Continue" }).click(); // Nothing to save, but still a way forward.
  const tour = page.getByRole("dialog");
  await expect(tour.getByRole("heading", { name: "Fill your pantry" })).toBeVisible();
  // On a phone it rises from the bottom, in thumb reach, like every other sheet.
  await expect.poll(async () => { const b = (await tour.boundingBox())!; return Math.round(b.y + b.height); }).toBe(page.viewportSize()!.height);
  for (const next of ["Ask what you can cook", "Cook hands-free", "Shop for what's missing"]) {
    await tour.getByRole("button", { name: "Next" }).click();
    await expect(tour.getByRole("heading", { name: next })).toBeVisible();
  }
  await tour.getByRole("button", { name: "Back" }).click();
  await tour.getByRole("button", { name: "Next" }).click();
  const saved = page.waitForResponse((r) => r.request().method() === "POST");
  await tour.getByRole("button", { name: "Fill my pantry" }).click();
  await saved;
  await expect(page.getByRole("heading", { name: "My Pantry" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "What can I cook today?" })).toBeVisible();
  await expect(tour).toHaveCount(0);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Quick tour" }).click();
  await expect(tour.getByText("Step 1 of 4")).toBeVisible();
});

test("voice tips appear the first time you cook, and stay a tap away", async ({ page }) => {
  await signUp(page);
  await openRecipe(page, "Chicken Adobo");
  await page.getByRole("link", { name: "Start cooking" }).click();
  const tips = page.getByRole("dialog", { name: "Cook without touching your screen" });
  await expect(tips.getByText("Start mo na yung timer")).toBeVisible();
  const saved = page.waitForResponse((r) => r.request().method() === "POST");
  await page.keyboard.press("Escape"); // Closing any way counts as seen.
  await saved;
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.getByText(/^Step 1 of/)).toBeVisible();
  await expect(tips).toHaveCount(0);
  await page.getByRole("button", { name: "Voice and screen settings" }).click();
  await page.getByRole("button", { name: "What can I say?" }).click();
  await expect(tips).toBeVisible();
});

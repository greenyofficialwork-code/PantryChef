import { expect, test } from "@playwright/test";
import { signUp } from "./helpers";

test("sign up, log out, wrong password, log in and return to where you were @desktop", async ({ page }) => {
  await page.goto("/pantry");
  await expect(page).toHaveURL(/\/login\?next=%2Fpantry/);
  const { email, password } = await signUp(page);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/pantry");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "don't match" })).toBeVisible();
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "My Pantry" })).toBeVisible();
});

test("signed-out visitors can't reach the API, and login won't redirect off-site", async ({ page, request }) => {
  expect((await request.post("/api/recipes/generate", { data: {} })).status()).toBe(401);
  await page.goto("/login?next=//evil.example");
  await expect(page.locator("input[name=next]")).toHaveValue("/");
});

test("preferences persist and allergies change what is suggested", async ({ page }) => {
  await signUp(page);
  await page.goto("/discover");
  await page.getByLabel("Country").selectOption("PH");
  await expect(page.getByRole("button", { name: "Sinigang na Hipon" })).toBeVisible();
  await page.goto("/profile");
  await page.getByRole("button", { name: "Shellfish" }).click();
  await page.getByLabel("Another allergy").fill("Mango");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("Language").selectOption("taglish");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Na-save ang profile.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Hipon, alimango at kabibe" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Wika")).toHaveValue("taglish");
  await page.goto("/discover?country=PH");
  await expect(page.getByRole("button", { name: "Chicken Adobo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sinigang na Hipon" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mango Yogurt Cups" })).toHaveCount(0);
});

test("deleting the account signs you out for good", async ({ page }) => {
  const { email, password } = await signUp(page);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "don't match" })).toBeVisible();
});

import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { makeAdmin } from "../make-admin";
import { fakeSpeech, openRecipe, say, signUp, spoken } from "./helpers";

const setProfile = async (page: Page, fn: () => Promise<unknown>) => {
  await page.goto("/profile");
  await fn();
  await page.getByRole("button", { name: "Save profile" }).click();
};
const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test.describe("someone in Madrid", () => {
  test.use({ locale: "es-ES", timezoneId: "Europe/Madrid" });
  test("signs up, sets up and browses in Spanish without choosing it first", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.getByLabel("Tu nombre").fill("Lucía");
    await page.getByLabel("Correo electrónico").fill(`e2e-${crypto.randomUUID()}@example.com`);
    await page.getByLabel("Contraseña").fill("adobo-sa-gata-88");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("heading", { name: "Te damos la bienvenida a PantryChef" })).toBeVisible();
    await expect(page.getByLabel("Idioma")).toHaveValue("es");
    await page.getByLabel("País (opcional)").selectOption({ label: "España" });
    await page.getByRole("button", { name: "Cacahuete" }).click();
    await page.getByRole("button", { name: "Guardar y continuar" }).click();
    await expect(page.getByText("Perfil guardado.")).toBeVisible();
    await page.goto("/pantry");
    await page.getByRole("button", { name: "Añadir un ingrediente" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("combobox", { name: "Ingrediente" }).fill("ajo");
    await expect(sheet.getByRole("option").first()).toContainText(/ajo/i);
    await page.goto("/explore/ES");
    await expect(page.getByRole("heading", { level: 1, name: "España" })).toBeVisible();
  });
});

test("Arabic reads right to left and nothing runs off a phone screen", async ({ page }) => {
  await signUp(page);
  await setProfile(page, () => page.getByLabel("Language").selectOption("ar"));
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  for (const path of ["/", "/pantry", "/discover", "/explore", "/explore/JP", "/explore/search", "/cookbooks", "/favorites", "/shopping", "/profile", "/assistant", "/contribute"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await noSideways(page);
  }
});

test("long words in every language fit a phone", async ({ page }) => {
  await signUp(page);
  let save = "Save profile";
  for (const lang of ["fil", "es", "fr", "de", "it", "ja", "ko", "zh", "pt", "hi", "id", "th", "vi"]) {
    await page.goto("/profile");
    await page.locator("select").filter({ has: page.locator('option[value="taglish"]') }).selectOption(lang);
    await page.getByRole("button", { name: save }).click();
    save = JSON.parse(readFileSync(`src/lib/i18n/messages/${lang}.json`, "utf8"))["Save profile"];
    await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${lang}`));
    for (const path of ["/", "/explore", "/profile"]) { await page.goto(path); await noSideways(page); }
    await expect(page.getByRole("navigation").first()).not.toContainText("Shopping");
  }
});

test("explore by country, open a recipe, and find it as recently viewed @desktop", async ({ page }) => {
  await signUp(page);
  await page.goto("/explore");
  await page.getByLabel("Find a country").fill("japan");
  await page.getByRole("link", { name: /Japan/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Japan" })).toBeVisible();
  const first = page.getByRole("article").first();
  const title = (await first.getByRole("heading").textContent())!;
  await first.getByRole("button", { name: title, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByText("Home version").first()).toBeVisible();
  await expect(page.getByText("haven't been verified")).toBeVisible();
  await page.goto("/cookbooks");
  await page.getByRole("link", { name: /Japanese Home Cooking/ }).click();
  await expect(page.getByRole("article").first()).toBeVisible();
});

test("search finds dishes by local ingredient names and filters; countries without recipes say so", async ({ page }) => {
  await signUp(page);
  await page.goto("/explore/search?q=garnelen");
  await expect(page.getByRole("article").first()).toBeVisible();
  await page.goto("/explore/search");
  await page.getByLabel("Any diet").selectOption("vegan");
  await expect(page).toHaveURL(/diet=vegan/);
  await expect(page.getByRole("article").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Chicken Adobo" })).toHaveCount(0);
  await page.goto("/explore/search?q=zzzz");
  await expect(page.getByText("Nothing matches")).toBeVisible();
  await page.goto("/explore/VA");
  await expect(page.getByText("No recipes from", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Share a recipe" }).click();
  await expect(page.getByLabel("Country")).toHaveValue("VA");
});

test("a recipe is translated once, keeps its amounts, and shows converted ones beside them", async ({ page }) => {
  await signUp(page);
  await setProfile(page, async () => { await page.getByLabel("Language").selectOption("fr"); await page.getByLabel("Measurements").selectOption("us"); });
  await expect(page.getByText("Profil enregistré.")).toBeVisible();
  await openRecipe(page, "Chicken Adobo").catch(() => {});
  await expect(page.getByRole("heading", { level: 1 })).toContainText("[tr] Chicken Adobo");
  await expect(page.getByText("Traduction automatique.", { exact: false })).toBeVisible();
  await expect(page.getByText("Cuisson", { exact: true })).toBeVisible();
  const chicken = page.locator("li[data-status]").first();
  await expect(chicken).toContainText("800 g");
  await expect(chicken).toContainText(/lb/);
  await page.getByRole("button", { name: "Voir l'original" }).click();
  await expect(page.getByRole("heading", { level: 1 })).not.toContainText("[tr]");
});

test("hands-free cooking in Spanish", async ({ page }) => {
  await fakeSpeech(page);
  await signUp(page);
  await setProfile(page, () => page.getByLabel("Language").selectOption("es"));
  await expect(page.getByText("Perfil guardado.")).toBeVisible();
  await page.goto("/explore/search?q=Chicken+Adobo");
  await page.getByRole("article").first().getByRole("button").first().click();
  await page.getByRole("link", { name: "Empezar a cocinar" }).click();
  await page.getByRole("button", { name: "Entendido" }).click();
  await page.getByRole("button", { name: "Activar control por voz" }).click();
  await say(page, "no inicies el temporizador");
  await expect(page.getByText("Vamos al siguiente paso.")).toHaveCount(0);
  await say(page, "siguiente paso");
  await expect(page.getByText(/^Paso 2 de/)).toBeVisible();
  await say(page, "temporizador de cinco minutos");
  await expect(page.getByText(/^0?(5:00|4:5\d)$/).first()).toBeVisible();
  expect(await spoken(page)).toContain("Ha empezado el temporizador de 5 minutos.");
});

test("a member's recipe is published only after an administrator approves it @desktop", async ({ browser }) => {
  test.setTimeout(90_000);
  const cook = await (await browser.newContext()).newPage();
  const boss = await (await browser.newContext()).newPage();
  await signUp(cook, "Ana Reyes");
  makeAdmin((await signUp(boss)).email);
  await cook.goto("/admin");
  await expect(cook.getByText("Nothing on this shelf")).toBeVisible();

  const title = `Lola's Ginger Soup ${crypto.randomUUID().slice(0, 6)}`;
  await cook.goto("/contribute");
  await cook.getByLabel("Recipe name").fill(title);
  await cook.getByLabel("Country").selectOption("PH");
  await expect(cook.getByLabel("Cuisine")).toHaveValue("Filipino");
  await cook.getByLabel("Describe it in a sentence").fill("A light ginger soup for rainy evenings.");
  await cook.getByLabel("Ingredients, one per line").fill("500 g chicken, cut up\n30 g ginger, sliced\n1.5 l water\n?1 tsp salt");
  await cook.getByLabel("Step 1 instructions").fill("Simmer the chicken and ginger in the water for 30 minutes, then add peanut butter.");
  await cook.getByLabel("Step 2 instructions").fill("Taste and serve hot.");
  await cook.getByLabel("How do you know this recipe?").fill("My grandmother in Iloilo");
  await cook.getByRole("checkbox").check();
  await cook.getByRole("button", { name: "Send for review" }).click();
  await expect(cook.getByText(/mention something that isn't in the ingredients: Peanut/)).toBeVisible();
  await cook.getByLabel("Step 1 instructions").fill("Simmer the chicken and ginger in the water for 30 minutes.");
  await cook.getByRole("button", { name: "Send for review" }).click();
  await expect(cook.getByText("Waiting for review")).toBeVisible();
  await cook.goto(`/explore/search?q=${encodeURIComponent(title)}`);
  await expect(cook.getByRole("button", { name: title })).toHaveCount(0);

  await boss.goto("/admin/submissions");
  const card = boss.getByRole("article").filter({ hasText: title });
  await expect(card).toContainText("no step has a food safety note");
  await card.getByRole("button", { name: "Approve" }).click();
  await expect(boss.getByText("Published as a community recipe.")).toBeVisible();

  await openRecipe(cook, title);
  await expect(cook.getByText("Community recipe").first()).toBeVisible();
  await expect(cook.getByText("Ana Reyes").first()).toBeVisible();
  await expect(cook.getByText("My grandmother in Iloilo")).toBeVisible();
});

test("administrators import, verify and restore recipes; claims need a source @desktop", async ({ page }) => {
  test.setTimeout(90_000);
  makeAdmin((await signUp(page)).email);
  const title = `Imported Bean Stew ${crypto.randomUUID().slice(0, 6)}`;
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Library overview" })).toBeVisible();
  await page.goto("/admin/import");
  await page.getByLabel("Source").fill("A public-domain cookbook, 1901");
  await page.getByLabel("Licence name").fill("Public domain");
  const one = { title, description: "A plain stew of white beans.", country_code: "ES", cuisine: "Spanish", servings: 4, ingredients: ["300 g White beans", "1 pcs Onion, chopped"], steps: ["Boil the beans for 60 minutes.", "Add the onion and serve."] };
  await page.getByLabel("Recipes (JSON)").fill(JSON.stringify([one, one, { ...one, title: "Chicken Adobo" }]));
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Import as drafts" }).click();
  await expect(page.getByText("Added 1, skipped 2.")).toBeVisible();

  await page.goto(`/admin/recipes?q=${encodeURIComponent(title)}`);
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await page.getByLabel(/I checked this recipe/).check();
  await page.getByLabel("What it claims to be").selectOption("traditional");
  await page.getByLabel("Status").selectOption("published");
  await page.getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByText("Add the source you checked this recipe against.")).toBeVisible();
  await page.getByRole("button", { name: "Add a source" }).click();
  await page.getByLabel("Source 2 title").fill("Regional cookery reference");
  await page.getByLabel("Source 2 licence").fill("Cited only");
  await page.getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByText("Recipe saved.")).toBeVisible();
  await expect(page.getByLabel("What it claims to be")).toHaveValue("traditional");

  await page.getByLabel(/I checked this recipe/).uncheck();
  await page.getByLabel("Describe it in a sentence").fill("A changed description of the stew.");
  await page.getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByText("Now on version 2.")).toBeVisible();
  await expect(page.getByLabel("What it claims to be")).toHaveValue("home_version");
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByText("Now on version 3.")).toBeVisible();
  await expect(page.getByLabel("Describe it in a sentence")).toHaveValue("A plain stew of white beans.");
});

test("privacy is public and the export holds only your own data", async ({ page, request }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "What goes to the AI" })).toBeVisible();
  expect((await request.get("/api/account/export")).status()).toBe(401);
  const { email } = await signUp(page, "Zed Export");
  const data = await (await page.request.get("/api/account/export")).json();
  expect(data).toMatchObject({ email, recipe_submissions: [], pantry_items: [] });
  expect(data.profiles).toHaveLength(1);
});

import { expect, type Page } from "@playwright/test";

/** Scriptable stand-ins for the microphone and speaker, which headless browsers don't have. */
export async function fakeSpeech(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    let active: { onresult?: (e: unknown) => void; onend?: () => void } | null = null;
    const setActive = (r: typeof active) => { active = r; };
    class FakeRecognition {
      onresult?: (e: unknown) => void;
      onend?: () => void;
      start() { setActive(this); }
      abort() { if (active === this) active = null; setTimeout(() => this.onend?.(), 0); }
    }
    w.SpeechRecognition = w.webkitSpeechRecognition = FakeRecognition;
    w.__listening = () => !!active;
    w.__say = (text: string) => {
      const r = active!;
      active = null;
      r.onresult!({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
      setTimeout(() => r.onend?.(), 0);
    };
    const spoken: string[] = [];
    w.__spoken = spoken;
    Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [], cancel() {}, addEventListener() {}, speak(u: SpeechSynthesisUtterance) { spoken.push(u.text); setTimeout(() => u.onend?.(new Event("end") as SpeechSynthesisEvent), 30); } } });
  });
}
export async function say(page: Page, text: string) {
  await page.waitForFunction(() => (window as unknown as { __listening(): boolean }).__listening());
  await page.evaluate((t) => (window as unknown as { __say(t: string): void }).__say(t), text);
}
export const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.join(" "));

export async function signUp(page: Page, name = "Maria Santos") {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto("/signup");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("adobo-sa-gata-88");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Welcome to PantryChef" })).toBeVisible();
  return { email, password: "adobo-sa-gata-88" };
}

export async function addIngredient(page: Page, name: string, amount: string, unit?: string, expires?: string) {
  await page.getByRole("button", { name: "Add ingredient" }).or(page.getByRole("button", { name: "Add an ingredient" })).first().click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("combobox", { name: "Ingredient" }).fill(name);
  await sheet.getByRole("combobox", { name: "Ingredient" }).press("Tab");
  await sheet.getByLabel("Amount").fill(amount);
  if (unit) await sheet.getByLabel("Unit").selectOption(unit);
  if (expires) await sheet.getByLabel("Expiration date").fill(expires);
  await sheet.getByRole("button", { name: "Add to pantry" }).click();
  await expect(sheet).toBeHidden();
}
export const manilaDate = (offset = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(Date.now() + offset * 86_400_000);

/** Opens a recipe from the library. */
export async function openRecipe(page: Page, title: string) {
  await page.goto(`/explore/search?q=${encodeURIComponent(title)}`);
  await page.getByRole("button", { name: title }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}
export async function cook(page: Page, title: string) {
  await openRecipe(page, title);
  await page.getByRole("link", { name: "Start cooking" }).click();
  await page.getByRole("button", { name: "Got it" }).click(); // First-time voice tips.
  await expect(page.getByText(/^Step 1 of/)).toBeVisible();
}

import { expect, test } from "@playwright/test";
import { addIngredient, cook, fakeSpeech, say, signUp, spoken } from "./helpers";

test("timers: manual start, pause, adjust, several at once, reload, completion @desktop", async ({ page }) => {
  await fakeSpeech(page);
  await page.clock.install();
  await signUp(page);
  await cook(page, "Chicken Adobo");
  await expect(page.getByRole("timer")).toHaveCount(0); // never starts by itself
  await expect(page.getByRole("button", { name: /^Next/ })).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Start 06:00 timer" }).click();
  const browning = page.getByRole("article", { name: "Browning timer" });
  await page.clock.fastForward(60_000);
  await expect(browning.getByRole("timer")).toHaveText(/^0(5:00|4:5\d)$/);
  await browning.getByRole("button", { name: "Pause Browning" }).click();
  const paused = await browning.getByRole("timer").textContent();
  await page.clock.fastForward(120_000);
  await expect(browning.getByRole("timer")).toHaveText(paused!);
  await browning.getByRole("button", { name: "Add a minute to Browning" }).click();
  await browning.getByRole("button", { name: "Resume Browning" }).click();

  await page.getByRole("button", { name: "Timers" }).click();
  await page.getByRole("button", { name: "New timer" }).click();
  await page.getByLabel("Name").fill("Rice");
  await page.getByLabel("Minutes").fill("20");
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  // Changing step leaves both running.
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: /^Next/ }).click();
  await expect(page.getByText("Step 4 of 6")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(2);
  await page.waitForTimeout(600);

  await page.reload();
  await expect(page.getByText("Step 4 of 6")).toBeVisible(); // progress kept too
  await expect(page.getByRole("article", { name: "Rice timer" }).getByRole("timer")).toHaveText(/^19:/);
  await page.clock.fastForward(7 * 60_000);
  await expect(browning).toContainText("Your cooking timer is complete!");
  await expect.poll(() => spoken(page)).toContain("Your cooking timer is complete!");
  await expect(page.getByRole("article", { name: "Rice timer" }).getByRole("timer")).toHaveText(/^1[23]:/);
  await browning.getByRole("button", { name: "Restart" }).click();
  await expect(browning.getByRole("timer")).toHaveText(/^0(6:00|5:5\d)$/);
  await browning.getByRole("button", { name: "Remove Browning timer" }).click();
  await expect(browning).toHaveCount(0);

  // The timer follows you around the app.
  await page.getByRole("link", { name: /Exit cooking mode/ }).click();
  await expect(page.getByRole("button", { name: /Rice 1[23]:/ })).toBeVisible();
  await page.clock.fastForward(20 * 60_000);
  await expect(page.getByRole("alert").filter({ hasText: "Rice" })).toContainText("Your cooking timer is complete!");
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Rice" })).toHaveCount(0);
});

test("hands-free: English, Filipino and Taglish commands do real things", async ({ page }) => {
  await fakeSpeech(page);
  await signUp(page);
  await cook(page, "Chicken Adobo");
  const reply = page.getByTestId("voice-reply");
  const mic = page.getByRole("button", { name: "Start voice control" });
  await mic.click();
  await expect(page.getByRole("button", { name: "Stop listening" })).toBeVisible();

  await say(page, "PantryChef, next step na");
  await expect(page.getByText("Step 2 of 6")).toBeVisible();
  await expect.poll(() => spoken(page)).toContain("Push the chicken aside");
  await say(page, "go to step four");
  await expect(page.getByText("Step 4 of 6")).toBeVisible();
  await say(page, "Start mo na yung timer");
  await expect(reply).toContainText("Nagsimula na ang 25 minuto na timer.");
  const chicken = page.getByRole("article", { name: "Chicken timer" });
  await expect(chicken).toHaveAttribute("data-status", "running");
  await say(page, "start a 20 minute rice timer");
  await expect(page.getByRole("article", { name: "Rice timer" })).toHaveAttribute("data-status", "running");
  await say(page, "Pause the timer");
  await expect(reply).toContainText("Which timer should I pause: Chicken or Rice?");
  await expect(chicken).toHaveAttribute("data-status", "running");
  await say(page, "chicken");
  await expect(chicken).toHaveAttribute("data-status", "paused");
  await say(page, "Ituloy mo na yung timer ng manok");
  await expect(chicken).toHaveAttribute("data-status", "running");
  await say(page, "add five more minutes to the rice timer");
  await expect(page.getByRole("article", { name: "Rice timer" }).getByRole("timer")).toHaveText(/^2[45]:/);
  await say(page, "Ilang minutes pa yung rice?");
  await expect(reply).toContainText("pa ang natitira sa Rice");
  await say(page, "How much garlic do I need?");
  await expect(reply).toContainText("You need 6 cloves of Garlic.");
  await say(page, "Ulitin mo yung instructions");
  await expect.poll(async () => (await spoken(page)).match(/simmer over low heat for 25 minutes/g)?.length).toBeGreaterThanOrEqual(2);
  await expect(page.getByText("Step 4 of 6")).toBeVisible();

  await page.getByRole("button", { name: "Stop listening" }).click();
  await expect(mic).toBeVisible();
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as unknown as { __listening(): boolean }).__listening())).toBe(false);
});

test("open questions go to the AI, whose actions also run for real", async ({ page }) => {
  await fakeSpeech(page);
  await signUp(page);
  await cook(page, "Chicken Adobo");
  await page.getByRole("button", { name: "Type instead" }).click();
  const box = page.getByLabel("Type a command or question");
  await box.fill("Can I use butter instead of oil?");
  await box.press("Enter");
  await expect(page.getByTestId("voice-reply")).toContainText("Yes, butter works here. It browns faster than oil. (1)");
  await expect.poll(() => spoken(page)).toContain("butter works here");
  await box.fill("kick off seven for the sauce would you");
  await box.press("Enter");
  // Step 5 of this recipe has a "Sauce" timer of a different length, so this one is its own.
  await expect(page.getByRole("article", { name: "Sauce timer" }).getByRole("timer")).toHaveText(/^0(7:00|6:5\d)$/);
});

test("microphone problems are explained, and typing always works", async ({ page, context }) => {
  await context.clearPermissions();
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.SpeechRecognition = w.webkitSpeechRecognition = class { onerror?: (e: { error: string }) => void; onend?: () => void; start() { setTimeout(() => { this.onerror?.({ error: "not-allowed" }); this.onend?.(); }, 10); } abort() {} };
  });
  await signUp(page);
  await cook(page, "Miso Soup with Tofu");
  await page.getByRole("button", { name: "Start voice control" }).click();
  await expect(page.getByText("Microphone access is blocked", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByLabel("Type a command or question").fill("next step");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Step 2 of 4")).toBeVisible();
});

test("finishing updates the pantry and history once", async ({ page }) => {
  await fakeSpeech(page);
  await signUp(page);
  await page.goto("/pantry");
  await addIngredient(page, "Eggs", "10", "pcs");
  await addIngredient(page, "Tomato", "3", "pcs");
  await cook(page, "Tomato and Egg Stir-Fry");
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: /^Next/ }).click();
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await expect(page.getByText("10 pcs → 6 pcs")).toBeVisible();
  await expect(page.getByText("3 pcs → used up")).toBeVisible();
  await page.getByRole("button", { name: "5 stars" }).click();
  await page.getByRole("button", { name: "Save and finish" }).click();
  await expect(page.getByRole("link", { name: "Start cooking" })).toBeVisible();
  await page.goto("/pantry");
  await expect(page.getByRole("listitem").filter({ hasText: "Eggs" })).toContainText("6 pcs");
  await expect(page.getByRole("listitem").filter({ hasText: "Tomato" })).toContainText("None left");
  await page.goto("/favorites?tab=history");
  await expect(page.getByRole("listitem").filter({ hasText: "Tomato and Egg" })).toContainText("Completed");
});

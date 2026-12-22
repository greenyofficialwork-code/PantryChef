import { expect, test } from "@playwright/test";
import { cook, signUp } from "./helpers";

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["microphone"] });

test("falls back to tap, record and transcribe", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.SpeechRecognition = w.webkitSpeechRecognition = undefined;
  });
  await signUp(page);
  await cook(page, "Miso Soup with Tofu");
  await page.getByRole("button", { name: "Start voice control" }).click();
  await expect(page.getByText("Recording. Tap the microphone when you're done.")).toBeVisible();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Finish recording" }).click();
  await expect(page.getByText("Step 2 of 4")).toBeVisible();
});

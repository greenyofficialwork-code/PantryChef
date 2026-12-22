import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "allow" });
test("offline, the app says so instead of showing a browser error", async ({ page, context }) => {
  await page.goto("/login");
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
  await context.setOffline(true);
  await page.goto("/pantry");
  await expect(page.getByRole("heading")).toContainText(/offline/i);
  const cached = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)))).flat());
  expect(cached.filter((p) => !/^\/(_next\/static|icons)\/|^\/offline$/.test(p))).toEqual([]);
});

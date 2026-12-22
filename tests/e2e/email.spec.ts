import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { signUp } from "./helpers";

/** Reads the newest message from Mailpit, the mail catcher that `supabase start` runs. */
async function linkFor(request: APIRequestContext, email: string) {
  let href = "";
  await expect(async () => {
    const { messages } = await (await request.get(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
    const { HTML } = await (await request.get(`http://127.0.0.1:54324/api/v1/message/${messages[0].ID}`)).json();
    href = HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&");
  }).toPass();
  return href;
}
async function askForReset(page: Page, email: string) {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("a reset link is on its way", { exact: false })).toBeVisible();
}

test("a reset link lets you choose a new password", async ({ page, context, request }) => {
  const { email } = await signUp(page);
  await context.clearCookies();
  await askForReset(page, email);
  await page.goto(await linkFor(request, email));
  await expect(page).toHaveURL(/reset-password/);
  await page.getByLabel("New password").fill("a-brand-new-passphrase");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL("/");
  await context.clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-brand-new-passphrase");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/");
});

test("a token_hash link works on another device, once", async ({ page, context, browser, request }) => {
  const { email } = await signUp(page);
  await context.clearCookies();
  await askForReset(page, email);
  const token = new URL(await linkFor(request, email)).searchParams.get("token");
  const other = await (await browser.newContext()).newPage();
  const link = `http://localhost:3000/auth/callback?token_hash=${token}&type=recovery&next=/reset-password`;
  await other.goto(link);
  await expect(other).toHaveURL(/reset-password/);
  await other.context().clearCookies();
  await other.goto(link);
  await expect(other).toHaveURL(/login\?error=link/);
});

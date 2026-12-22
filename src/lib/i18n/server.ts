import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { LANGUAGE_CODES, negotiate } from "./languages";
import { MESSAGES } from "./messages";
import { makeT } from "./translate";

/** The saved choice, or the browser's language on a first visit. */
export const getLang = cache(async () => {
  const saved = (await cookies()).get("lang")?.value;
  return saved && LANGUAGE_CODES.includes(saved) ? saved : negotiate((await headers()).get("accept-language"));
});
export const getMessages = cache(async () => (await MESSAGES[await getLang()]?.()) ?? {});
export const getT = cache(async () => makeT(await getMessages()));

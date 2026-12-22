import type { Messages } from "../translate";

const json = (load: () => Promise<{ default: Messages }>) => () => load().then((m) => m.default);
/**
 * English text is the key, and each file is loaded only for people who use that language. en.json lists every
 * text the interface has. Fill gaps with `npm run translate -- <code>`, then have a speaker read them.
 */
export const MESSAGES: Record<string, () => Promise<Messages>> = {
  fil: json(() => import("./fil.json")), taglish: json(() => import("./fil.json")), es: json(() => import("./es.json")), fr: json(() => import("./fr.json")), de: json(() => import("./de.json")),
  it: json(() => import("./it.json")), ja: json(() => import("./ja.json")), ko: json(() => import("./ko.json")), zh: json(() => import("./zh.json")), ar: json(() => import("./ar.json")),
  pt: json(() => import("./pt.json")), hi: json(() => import("./hi.json")), id: json(() => import("./id.json")), th: json(() => import("./th.json")), vi: json(() => import("./vi.json")),
};

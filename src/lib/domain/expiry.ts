import { localeTag } from "../i18n/languages";
import { makeT, type T } from "../i18n/translate";

/** Date-only expiry logic. Dates are "YYYY-MM-DD" in the user's own time zone. */
export type Freshness = "expired" | "today" | "soon" | "week" | "fresh" | "none";

export function todayIn(timeZone: string | undefined, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000);

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date + "T00:00:00Z") + days * 86_400_000).toISOString().slice(0, 10);

export function freshness(expiresOn: string | null, today: string): Freshness {
  if (!expiresOn) return "none";
  const d = daysBetween(today, expiresOn);
  if (d < 0) return "expired";
  if (d === 0) return "today";
  if (d <= 3) return "soon";
  if (d <= 7) return "week";
  return "fresh";
}
export const isExpired = (e: string | null, today: string) => freshness(e, today) === "expired";
export const isExpiringSoon = (e: string | null, today: string) => ["today", "soon"].includes(freshness(e, today));

export function expiryLabel(expiresOn: string | null, today: string, t: T = makeT({}), lang = "en"): string {
  if (!expiresOn) return t("No date");
  const d = daysBetween(today, expiresOn);
  if (d < -1) return t("Expired {n} days ago", { n: -d });
  if (d === -1) return t("Expired yesterday");
  if (d === 0) return t("Use today");
  if (d === 1) return t("Use by tomorrow");
  return d <= 60 ? t("{n} days left", { n: d }) : t("Until {date}", { date: new Date(expiresOn + "T00:00:00Z").toLocaleDateString(localeTag(lang), { month: "short", year: "numeric", timeZone: "UTC" }) });
}

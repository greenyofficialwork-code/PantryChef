/** Finds the cooking duration in an instruction, in English, Filipino or Taglish. */
const N = String.raw`(\d+(?:[.,]\d+)?|\d+\s+\d\/\d|½|¼|¾)`;
const HOUR = String.raw`(?:hours?|hrs?|oras)`;
const MIN = String.raw`(?:minutes?|mins?|minuto)`;
const SEC = String.raw`(?:seconds?|secs?|segundo)`;
const RANGE = String.raw`(?:${N}\s*(?:-|–|—|to|hanggang)\s*)?`;
const SEP = String.raw`(?:\s*-?\s*|\s+na\s+)`;

const num = (s: string) => {
  const glyph = { "½": 0.5, "¼": 0.25, "¾": 0.75 }[s];
  if (glyph) return glyph;
  const mixed = s.match(/^(\d+)\s+(\d)\/(\d)$/);
  if (mixed) return +mixed[1] + +mixed[2] / +mixed[3];
  return parseFloat(s.replace(",", "."));
};

/** Seconds for the first duration mentioned, or null. A range uses its lower bound: check early, then add time. */
export function parseDuration(text: string): number | null {
  const t = text.toLowerCase();
  const grab = (unit: string) => {
    const m = t.match(new RegExp(`(?<![\\d/.])${RANGE}${N}${SEP}${unit}\\b`));
    return m ? { at: m.index!, end: m.index! + m[0].length, value: num(m[1] ?? m[2]) } : null;
  };
  const h = grab(HOUR);
  const m = grab(MIN);
  const s = grab(SEC);
  const found = [h && { ...h, mult: 3600 }, m && { ...m, mult: 60 }, s && { ...s, mult: 1 }].filter((x) => x !== null).sort((a, b) => a.at - b.at);
  if (!found.length) return null;
  let total = found[0].value * found[0].mult;
  // "1 hour and 30 minutes" is one duration; "fry 2 minutes, then simmer 1 hour" is not.
  for (let i = 1; i < found.length; i++) {
    const gap = t.slice(found[i - 1].end, found[i].at);
    if (found[i].mult < found[i - 1].mult && /^(\s|,|and|at)*$/.test(gap)) total += found[i].value * found[i].mult;
    else break;
  }
  return total > 0 ? Math.round(total) : null;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function spokenDuration(totalSeconds: number, lang: "en" | "fil" = "en"): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const parts: string[] = [];
  const add = (n: number, en: string, fil: string) => {
    if (n) parts.push(lang === "fil" ? `${n} ${fil}` : `${n} ${en}${n === 1 ? "" : "s"}`);
  };
  add(Math.floor(s / 3600), "hour", "oras");
  add(Math.floor((s % 3600) / 60), "minute", "minuto");
  if (s < 600) add(s % 60, "second", "segundo");
  return parts.join(lang === "fil" ? " at " : " and ") || (lang === "fil" ? "0 segundo" : "0 seconds");
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} hr ${min % 60} min` : `${h} hr`;
}

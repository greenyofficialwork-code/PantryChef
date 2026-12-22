import { getCatalogItem } from "./catalog";
import { convert, densityOf, formatQuantity, toUnit, UNITS, type Unit } from "./units";

/** "original" leaves recipes as written. The others add a conversion beside the original amount, never instead of it. */
export const SYSTEMS = { original: "As written", metric: "Metric (g, ml, °C)", us: "US (cups, oz, °F)" } as const;
export type MeasureSystem = keyof typeof SYSTEMS;
export const SYSTEM_KEYS = Object.keys(SYSTEMS) as [MeasureSystem, ...MeasureSystem[]];

const METRIC = new Set<Unit>(["mg", "g", "kg", "ml", "l"]);
const US = new Set<Unit>(["oz", "lb", "floz", "cup", "tbsp", "tsp"]);
const isLiquid = (key: string) => {
  const item = getCatalogItem(key);
  return !!item && (item.unit === "ml" || (item.category === "sauces" && /sauce|vinegar|oil|wine|mirin|juice|stock/.test(key)) || key === "honey" || key === "golden syrup");
};

/** The same amount in the reader's system, or null when it's already there or can't be converted honestly. */
export function convertedAmount(quantity: number | null, unit: string | null, key: string, system: MeasureSystem): string | null {
  const from = toUnit(unit);
  if (quantity == null || !from || system === "original") return null;
  const volume = UNITS[from].dim === "volume";
  if (system === "metric") {
    if (!US.has(from) || from === "tsp") return null; // Teaspoons are measured the same way everywhere.
    // A cup of flour and a cup of sugar weigh different amounts, so weight needs this ingredient's own density.
    const to: Unit | null = !volume ? "g" : isLiquid(key) ? "ml" : densityOf(key) ? "g" : null;
    const q = to && convert(quantity, from, to, key);
    return q ? formatQuantity(Math.round(q), to) : null;
  }
  if (!METRIC.has(from) || from === "mg") return null;
  const ml = volume ? convert(quantity, from, "ml", key) : isLiquid(key) || !densityOf(key) ? null : convert(quantity, from, "ml", key);
  if (ml != null) return formatQuantity(...(ml >= 60 ? [ml / 240, "cup"] : ml >= 15 ? [ml / 15, "tbsp"] : [ml / 5, "tsp"]) as [number, Unit]);
  const oz = convert(quantity, from, "oz", key);
  return oz == null ? null : oz >= 16 ? `${Math.round((oz / 16) * 10) / 10} lb` : `${Math.round(oz * 10) / 10} oz`;
}

const TEMP = /(\d{2,3})\s*°\s*([CF])\b(?!\s*[(/]\s*\d{2,3}\s*°)(?![^()]*°[CF]\))/g;
/** Adds the other scale after a temperature that only has one. Text that already gives both is left alone. */
export function withTemperatures(text: string, system: MeasureSystem): string {
  if (system === "original") return text;
  const want = system === "metric" ? "C" : "F";
  if (/°\s*C/.test(text) && /°\s*F/.test(text)) return text;
  return text.replace(TEMP, (all, n: string, scale: string) => {
    if (scale === want) return all;
    const v = want === "C" ? ((Number(n) - 32) * 5) / 9 : (Number(n) * 9) / 5 + 32;
    // Ovens are set in steps of five. Safe internal temperatures stay exact.
    return `${all} (${Number(n) >= 100 && v >= 100 ? Math.round(v / 5) * 5 : Math.round(v)}°${want})`;
  });
}

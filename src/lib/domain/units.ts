/** Units, conversion and human-friendly quantity formatting. */
export const UNITS = {
  mg: { label: "mg", dim: "mass", factor: 0.001 },
  g: { label: "g", dim: "mass", factor: 1 },
  kg: { label: "kg", dim: "mass", factor: 1000 },
  oz: { label: "oz", dim: "mass", factor: 28.3495 },
  lb: { label: "lb", dim: "mass", factor: 453.592 },
  ml: { label: "ml", dim: "volume", factor: 1 },
  l: { label: "L", dim: "volume", factor: 1000 },
  tsp: { label: "tsp", dim: "volume", factor: 5 },
  tbsp: { label: "tbsp", dim: "volume", factor: 15 },
  cup: { label: "cup", dim: "volume", factor: 240 },
  floz: { label: "fl oz", dim: "volume", factor: 29.5735 },
  pcs: { label: "pc", dim: "pcs", factor: 1 },
  clove: { label: "clove", dim: "clove", factor: 1 },
  head: { label: "head", dim: "head", factor: 1 },
  slice: { label: "slice", dim: "slice", factor: 1 },
  stalk: { label: "stalk", dim: "stalk", factor: 1 },
  bunch: { label: "bunch", dim: "bunch", factor: 1 },
  can: { label: "can", dim: "can", factor: 1 },
  pack: { label: "pack", dim: "pack", factor: 1 },
  pinch: { label: "pinch", dim: "volume", factor: 0.3 },
} as const;
export type Unit = keyof typeof UNITS;
export const UNIT_KEYS = Object.keys(UNITS) as [Unit, ...Unit[]];

const ALIASES: Record<string, Unit> = {
  milligram: "mg", milligrams: "mg", "fluid ounce": "floz", "fluid ounces": "floz", "fl oz": "floz", kilograms: "kg", tbs: "tbsp",
  gram: "g", grams: "g", kilo: "kg", kilos: "kg", kilogram: "kg", ounce: "oz", ounces: "oz", pound: "lb", pounds: "lb",
  milliliter: "ml", milliliters: "ml", liter: "l", liters: "l", litre: "l", teaspoon: "tsp", teaspoons: "tsp",
  tablespoon: "tbsp", tablespoons: "tbsp", cups: "cup", piece: "pcs", pieces: "pcs", pc: "pcs", cloves: "clove",
  heads: "head", slices: "slice", stalks: "stalk", bunches: "bunch", cans: "can", packs: "pack", packet: "pack",
};
export function toUnit(value: string | null | undefined): Unit | null {
  if (!value) return null;
  const v = value.toLowerCase().trim();
  return v in UNITS ? (v as Unit) : (ALIASES[v] ?? null);
}

/** Approximate grams for one unit of a countable, or per ml for a pourable, so "2 onions" compares with "150 g". */
const GRAMS_PER: Record<string, Partial<Record<string, number>>> = {
  onion: { pcs: 110 }, tomato: { pcs: 100 }, potato: { pcs: 170 }, "sweet potato": { pcs: 150 }, carrot: { pcs: 70 },
  garlic: { clove: 5, head: 50, pcs: 5, volume: 0.6 }, eggplant: { pcs: 200 }, "bell pepper": { pcs: 120 }, cucumber: { pcs: 250 },
  "chicken breast": { pcs: 200 }, "chicken thigh": { pcs: 150 }, "chicken drumstick": { pcs: 110 }, "chicken wings": { pcs: 90 },
  "pork chop": { pcs: 180 }, egg: { pcs: 50 }, banana: { pcs: 120 }, mango: { pcs: 200 }, apple: { pcs: 180 }, lemon: { pcs: 80 },
  "spring onion": { stalk: 15, bunch: 90, pcs: 15 }, celery: { stalk: 40, pcs: 40 }, zucchini: { pcs: 200 }, bread: { slice: 30, pcs: 30 },
  rice: { volume: 0.8 }, "cooked rice": { volume: 0.7 }, "brown rice": { volume: 0.8 }, flour: { volume: 0.53 }, sugar: { volume: 0.85 },
  "brown sugar": { volume: 0.85 }, cornstarch: { volume: 0.54 }, butter: { volume: 0.95 }, oats: { volume: 0.38 }, ginger: { volume: 0.5, pcs: 25 },
  cheese: { volume: 0.45 }, parmesan: { volume: 0.4 }, mozzarella: { volume: 0.45 }, breadcrumbs: { volume: 0.45 }, salt: { volume: 1.2 },
  milk: { volume: 1.03 }, "soy sauce": { volume: 1.15 }, honey: { volume: 1.4 }, yogurt: { volume: 1.03 }, "peanut butter": { volume: 1.08 },
  "frozen peas": { volume: 0.6 }, "mung beans": { volume: 0.85 }, cabbage: { head: 900, pcs: 900 }, "napa cabbage": { head: 1000, pcs: 1000 },
  "masa harina": { volume: 0.48 }, masarepa: { volume: 0.63 }, cornmeal: { volume: 0.65 }, semolina: { volume: 0.7 }, "rice flour": { volume: 0.66 }, "cocoa powder": { volume: 0.42 },
  bulgur: { volume: 0.75 }, couscous: { volume: 0.75 }, quinoa: { volume: 0.72 }, "red lentils": { volume: 0.8 }, "brown lentils": { volume: 0.8 }, "arborio rice": { volume: 0.83 }, "basmati rice": { volume: 0.77 },
  "shredded coconut": { volume: 0.36 }, breadcrumb: { volume: 0.45 }, raisins: { volume: 0.62 }, almonds: { volume: 0.6 }, walnuts: { volume: 0.42 }, peanuts: { volume: 0.6 }, "golden syrup": { volume: 1.4 }, tahini: { volume: 1 },
  "tomato paste": { volume: 1.08 }, ghee: { volume: 0.9 }, "sour cream": { volume: 0.97 }, ricotta: { volume: 1 }, plantain: { pcs: 180 }, leek: { pcs: 150 }, shallot: { pcs: 25 }, beet: { pcs: 110 },
  broccoli: { head: 350, pcs: 350 }, tofu: { pcs: 300, pack: 300 },
};

export const densityOf = (key: string) => GRAMS_PER[key]?.volume ?? null;

/** Convert, or return null when the two units can't be compared for this ingredient. */
export function convert(quantity: number, from: Unit, to: Unit, key = ""): number | null {
  if (from === to) return quantity;
  const a = UNITS[from];
  const b = UNITS[to];
  if (a.dim === b.dim) return (quantity * a.factor) / b.factor;
  const g = GRAMS_PER[key];
  if (!g) return null;
  const perA = a.dim === "mass" ? 1 : g[a.dim];
  const perB = b.dim === "mass" ? 1 : g[b.dim];
  if (!perA || !perB) return null;
  return (quantity * a.factor * perA) / (perB * b.factor);
}

const FRACTIONS: [number, string][] = [[0.125, "⅛"], [0.25, "¼"], [1 / 3, "⅓"], [0.5, "½"], [2 / 3, "⅔"], [0.75, "¾"]];

function formatNumber(n: number, metric: boolean) {
  if (metric) return String(n >= 100 ? Math.round(n / 5) * 5 : n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
  let whole = Math.floor(n + 1e-9);
  const rest = n - whole;
  if (rest < 0.06) return whole > 0 ? String(whole) : String(Math.round(n * 100) / 100);
  if (rest > 0.94) return String(++whole);
  const [, glyph] = FRACTIONS.reduce((best, f) => (Math.abs(f[0] - rest) < Math.abs(best[0] - rest) ? f : best));
  return whole ? `${whole}${glyph}` : glyph;
}

export function formatQuantity(quantity: number | null | undefined, unit: string | null | undefined): string {
  if (quantity == null) return "to taste";
  let u = toUnit(unit);
  let q = quantity;
  if (u === "g" && q >= 1000) [q, u] = [q / 1000, "kg"];
  else if (u === "ml" && q >= 1000) [q, u] = [q / 1000, "l"];
  const metric = u !== null && ["mg", "g", "kg", "ml", "l"].includes(u);
  const kiloLike = u === "kg" || u === "l";
  const n = kiloLike ? String(Math.round(q * 100) / 100) : formatNumber(q, metric);
  if (!u) return n;
  const label = UNITS[u].label;
  const plural = q > 1 && ["cup", "pcs", "clove", "head", "slice", "stalk", "can", "pack"].includes(u) ? "s" : "";
  if (u === "bunch" && q > 1) return `${n} bunches`;
  if (u === "pinch" && q > 1) return `${n} pinches`;
  return `${n} ${label}${plural}`;
}

/** Scale one quantity between serving counts. Every ingredient goes through here so scaling stays consistent. */
export const scaleQuantity = (quantity: number | null, from: number, to: number) =>
  quantity == null || from <= 0 ? quantity : Math.round(((quantity * to) / from) * 1000) / 1000;

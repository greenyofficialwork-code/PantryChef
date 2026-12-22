import { getCatalogItem } from "@/lib/domain/catalog";
import type { RecipeData } from "@/lib/domain/recipe";

/**
 * The picture for a recipe that has no photo yet: an overhead bowl drawn from its actual ingredients.
 * It is clearly an illustration, so it never passes for a photo of the dish.
 */
const COLORS: Record<string, string> = {
  tomato: "#c8452f", "tomato sauce": "#b8402a", "canned tomatoes": "#c2482f", carrot: "#e08a3c", egg: "#f3c74e", "spring onion": "#7fa35a", onion: "#e6d3dc", garlic: "#efe3c4",
  shrimp: "#ec9d7f", salmon: "#ec8f6b", kimchi: "#cf5a34", tofu: "#f4ecd8", eggplant: "#5b3d5c", "bell pepper": "#c93f33", mushroom: "#b89a78", chickpeas: "#d9b26c", mango: "#f0ac38",
  banana: "#efd68b", lemon: "#efd04f", calamansi: "#a6bd4a", cheese: "#efc35a", rice: "#f7f0de", "cooked rice": "#f7f0de", spinach: "#4f7a45", broccoli: "#5a8a4b", beef: "#7b4632", pork: "#b9795a",
  "soy sauce": "#5a3524", "curry powder": "#d49a35", yogurt: "#faf6ec", corn: "#f0c647", "kidney beans": "#7e3330", radish: "#f3eee4", potato: "#e3c27e",
};
const BY_CATEGORY: Record<string, string> = {
  meat: "#a8623f", seafood: "#e3a184", vegetables: "#6f9a55", fruits: "#e4a13f", dairy: "#f3e6c8", eggs: "#f3c74e", grains: "#ead9b0", pasta: "#ecd296", spices: "#8a9a4a",
  sauces: "#7a4a2f", baking: "#e6cfa0", canned: "#c98a4a", frozen: "#8fb36a", other: "#c8ad7f",
};
const BACKDROPS = ["#dfe3d0", "#ecd9c6", "#e8dcc0", "#d9dfd8", "#ead2c4"];

const colorOf = (key: string) => {
  const item = getCatalogItem(key);
  return COLORS[key] ?? (item?.parent ? COLORS[item.parent] : undefined) ?? BY_CATEGORY[item?.category ?? "other"];
};

/** Repeatable randomness, so a recipe always gets the same picture. */
function seeded(text: string) {
  let seed = 7;
  for (const c of text) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

export function RecipeArt({ recipe, className }: { recipe: RecipeData; className?: string }) {
  const rand = seeded(recipe.title);
  const backdrop = BACKDROPS[Math.floor(rand() * BACKDROPS.length)];

  const items = recipe.ingredients.filter((i) => i.key !== "water").map((i) => ({ key: i.key, cat: getCatalogItem(i.key)?.category ?? "other" }));
  const solids = items.filter((i) => !["spices", "sauces", "baking"].includes(i.cat));
  const starch = items.find((i) => i.cat === "grains" || i.cat === "pasta");
  const saucy = items.find((i) => ["tomato sauce", "canned tomatoes", "curry powder", "coconut milk", "soy sauce", "kimchi"].includes(i.key));
  const base = colorOf(starch?.key ?? saucy?.key ?? "miso");
  const pieces = (solids.length ? solids : items).filter((i) => i !== starch).slice(0, 7);

  // Golden-angle spiral: even coverage without looking like a grid.
  const placed = Array.from({ length: pieces.length ? 30 : 0 }, (_, i) => {
    const r = 11 * Math.sqrt(i + 0.6) + rand() * 4;
    const a = i * 2.39996 + rand() * 0.4;
    return { x: 200 + r * Math.cos(a) * 1.12, y: 134 + r * Math.sin(a) * 1.12, rot: Math.round(rand() * 180), s: 0.85 + rand() * 0.45, item: pieces[i % pieces.length] };
  });
  const n = (v: number) => Math.round(v * 10) / 10;

  return (
    <svg viewBox="0 0 400 268" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={`Illustration of ${recipe.title}`}>
      <rect width="400" height="268" fill={backdrop} />
      <ellipse cx="206" cy="146" rx="112" ry="110" fill="#5b4a30" opacity=".16" />
      <circle cx="200" cy="134" r="108" fill="#fbf7ee" />
      <circle cx="200" cy="134" r="93" fill="#e9dfcc" />
      <circle cx="200" cy="134" r="87" fill={base} />
      {starch?.cat === "pasta" &&
        Array.from({ length: 13 }, (_, i) => {
          const y = 74 + i * 10;
          return <path key={i} d={`M${n(140 + rand() * 20)} ${y} q30 ${n(rand() * 30 - 15)} 60 0 t60 ${n(rand() * 16 - 8)}`} stroke="#fff" strokeOpacity=".4" strokeWidth="4" fill="none" strokeLinecap="round" />;
        })}
      {placed.map((p, i) => {
        const fill = colorOf(p.item.key);
        const t = `translate(${n(p.x)} ${n(p.y)}) rotate(${p.rot}) scale(${n(p.s)})`;
        const leafy = ["spinach", "spring onion", "bok choy", "cabbage", "lettuce", "napa cabbage", "string beans", "parsley"].includes(p.item.key);
        if (leafy) return <path key={i} transform={t} d="M-15 0 Q0 -10 15 0 Q0 10 -15 0Z M-12 0H12" fill={fill} stroke="#fff" strokeOpacity=".35" />;
        if (["meat", "canned", "dairy"].includes(p.item.cat) || p.item.key === "tofu") return <rect key={i} transform={t} x="-12" y="-9" width="24" height="18" rx="6" fill={fill} stroke="#000" strokeOpacity=".1" />;
        if (p.item.cat === "seafood") return <path key={i} transform={t} d="M-12 6 A13 13 0 1 1 10 8 L4 2 A6 6 0 1 0 -5 2Z" fill={fill} stroke="#fff" strokeOpacity=".5" />;
        if (p.item.cat === "eggs") return <g key={i} transform={t}><ellipse rx="16" ry="13" fill="#fffaf0" /><circle r="7" fill={fill} /></g>;
        return <g key={i} transform={t}><circle r="11" fill={fill} stroke="#000" strokeOpacity=".08" /><circle r="6" fill="#fff" opacity=".22" /></g>;
      })}
    </svg>
  );
}

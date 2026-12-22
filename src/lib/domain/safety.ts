import { ALLERGENS, foreignMatches, type Allergen, type Trait, getCatalogItem, ingredientKey, resolveIngredient, slug } from "./catalog";

/**
 * Deterministic allergy and diet checks. The AI is told about restrictions, but we never rely on it:
 * anything it returns is screened here first.
 */
export const DIETS = {
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  pescatarian: "Pescatarian",
  halal: "Halal",
  no_pork: "No pork",
  no_beef: "No beef",
  gluten_free: "Gluten-free",
  dairy_free: "Dairy-free",
  low_carb: "Low-carb",
} as const;
export type Diet = keyof typeof DIETS;

const FORBIDDEN: Record<Diet, Trait[]> = {
  vegetarian: ["meat", "pork", "beef", "fish", "shellfish"],
  vegan: ["meat", "pork", "beef", "fish", "shellfish", "dairy", "egg", "animal"],
  pescatarian: ["meat", "pork", "beef"],
  halal: ["pork", "alcohol"],
  no_pork: ["pork"],
  no_beef: ["beef"],
  gluten_free: ["gluten"],
  dairy_free: ["dairy"],
  low_carb: ["high_carb"],
};

/** Word patterns for ingredients the catalog doesn't list: other species, brands and dishes that normally contain the allergen. */
const WORDS: [Trait, RegExp][] = [
  ["pork", /\b(pork|bacon|ham|prosciutto|pancetta|guanciale|lard|chicharon|lechon|baboy|liempo|longganisa|tocino|salami|pepperoni|chorizo|gelatine?|char siu|siomai|gyoza)\b/],
  ["beef", /\b(beef|baka|veal|steak|brisket|tapa|oxtail)\b/],
  ["meat", /\b(meat|meatballs?|chicken|manok|turkey|duck|lamb|goat|kambing|venison|rabbit|pork|bacon|ham|prosciutto|pancetta|guanciale|lard|chicharon|lechon|baboy|liempo|longganisa|tocino|salami|pepperoni|chorizo|beef|baka|veal|steak|brisket|tapa|oxtail|sausages?|liver|giniling|gelatine?|char siu|siomai|gyoza|balut)\b/],
  ["fish", /\b(fish|isda|tuna|salmon|anchov(y|ies)|bangus|milkfish|tilapia|cod|mackerel|sardines?|dashi|bonito|katsuobushi|patis|tuyo|tinapa|dilis|galunggong|tamban|tanigue|lapu lapu|maya maya|hito|catfish|pompano|pampano|talakitok|caviar|roe|tobiko|ikura|halibut|trout|(sea )?bass|snapper|grouper|haddock|pollock|pollack|herring|kippers?|eel|unagi|swordfish|mahi mahi|monkfish|flounder|sea bream|turbot|barramundi|basa fillets?|pangasius|whitebait|surimi|crab sticks?|kani|kamaboko|caesar|tapenade|puttanesca|worcestershire|furikake|bouillabaisse|garum|nam pla|nuoc mam|xo sauce)\b/],
  ["shellfish", /\b(shellfish|shrimps?|prawns?|crabs?|lobsters?|langoustines?|squid|calamari|pusit|cuttlefish|octopus|clams?|cockles?|mussels?|tahong|oysters?|scallops?|abalone|whelks?|escargot|snails?|hipon|bagoong|alamang|crayfish|crawfish|krill|scampi|belacan|surimi|kani|xo sauce)\b/],
  ["dairy", /\b(milk|buttermilk|cheese|cheesecake|butter|cream|creme|yogh?urt|ghee|whey|casein|caseinate|curds?|kefir|paneer|halloumi|feta|ricotta|mascarpone|brie|camembert|gouda|cheddar|gruyere|provolone|pecorino|parmigiano|keso|gatas|evaporada|condensada|custard|flan|bechamel|alfredo|parmesan|mozzarella|pesto|ranch|caesar|tzatziki|raita|lassi|dulce de leche|yema|pastillas|white chocolate|milk chocolate)\b/],
  ["egg", /\b(eggs?|itlog|balut|penoy|mayonnaise|mayo|aioli|meringues?|albumen|flan|custard|tartare? sauce|caesar|hollandaise|bearnaise|carbonara|brioche|eggnog|tortang|macarons?|yema|pancake mix|pancakes?|waffles?)\b/],
  ["gluten", /\b(wheat|flour|bread|flatbreads?|injera|breadcrumbs|panko|noodles?|pasta|spaghetti|macaroni|lasagn[ae]|penne|couscous|bulgur|barley|rye|spelt|farro|kamut|triticale|malt|seitan|semolina|soy sauce|toyo|ponzu|teriyaki|hoisin|crackers?|buns?|bagels?|baguettes?|brioche|croissants?|croutons?|naan|pita|roti|chapati|pancakes?|pancake mix|waffles?|pizza|tortillas?|udon|ramen|soba|miki|misua|mami|lomi|wrappers?|gyoza|siomai|cakes?|cookies?|biscuits?|pastry|phyllo|filo|tempura|bechamel|beer|ale|lager|surimi|kani)\b/],
  ["peanut", /\b(peanuts?|groundnuts?|mani|satay|kare kare|nuts?|nut mix)\b/],
  ["tree_nut", /\b(almonds?|cashews?|walnuts?|pecans?|pistachios?|hazelnuts?|macadamias?|chestnuts?|brazil nuts?|pili|pine nuts?|nutella|praline|kasuy|nuts?|marzipan|frangipane|amaretti|nougat|gianduja|baklava|pesto|dukkah|romesco)\b/],
  ["soy", /\b(soy|soya|soybeans?|tofu|tokwa|tempeh|edamame|miso|natto|taho|toyo|tausi|teriyaki|tamari|shoyu|ponzu|hoisin|yuba|doenjang|doubanjiang|ssamjang|black bean sauce|liquid aminos|textured vegetable protein|tvp)\b/],
  ["sesame", /\b(sesame|tahini|linga|hummus|houmous|furikake|zaatar|za atar|gomasio|halva|halvah|baba ganoush|dukkah|goma)\b/],
  ["alcohol", /\b(wine|beer|ale|lager|sake|rum|vodka|brandy|cognac|bourbon|whisk(e)?y|tequila|liqueur|gin|mirin|sherry|marsala|lambanog|tuba)\b/],
  ["animal", /\b(honey|milk|buttermilk|cheese|butter|cream|yogh?urt|ghee|whey|casein|eggs?|gelatine?|fish|shrimps?|meat|mayonnaise|mayo|aioli|flan|custard|balut|lard|kimchi)\b/],
];
/** Phrases that contain an allergen word but are not that allergen. */
const HARMLESS = /\b(cocoa butter|cream of tartar|butternut squash|water chestnuts?|rice (noodles?|flour|vermicelli|wrappers?)|rice paper( wrappers?)?|glass noodles|coconut (flour|wraps?)|corn tortillas?|wine vinegar|cooked|eggplants?|butter lettuce|butter beans?|oyster mushrooms?|ginger ale)\b/g;
/** Plant milks, butters and flours: not dairy or wheat, but still whatever they are made from. */
const PLANT = /\b(coconut|almond|cashew|hazelnut|walnut|macadamia|pistachio|peanut|soy|oat|rice|chickpea|tapioca|pea|hemp) (milk|cream|butter|yogh?urt|cheese|flour)\b/g;
const simplify = (text: string) => text.replace(PLANT, "$1").replace(HARMLESS, " ");

/** "Gluten-free soy sauce" rules out gluten only. It is still soy. */
const CLAIMS: [RegExp, Trait[]][] = [
  [/\b(gluten|wheat) free\b/, ["gluten"]],
  [/\b(dairy free|non dairy|milk free)\b/, ["dairy"]],
  [/\b(egg free|eggless)\b/, ["egg"]],
  [/\bsoy free\b/, ["soy"]],
  [/\bsesame free\b/, ["sesame"]],
  [/\bpeanut free\b/, ["peanut"]],
  [/\bnut free\b/, ["peanut", "tree_nut"]],
  [/\b(alcohol free|non alcoholic)\b/, ["alcohol"]],
  [/\b(vegan|plant based)\b/, ["dairy", "egg", "meat", "pork", "beef", "fish", "shellfish", "animal"]],
];

export function traitsOf(name: string): Set<Trait> {
  const known = resolveIngredient(name);
  if (known) return new Set(known.traits);
  const text = slug(name);
  const rest = simplify(text);
  const traits = new Set(WORDS.filter(([, re]) => re.test(rest)).map(([t]) => t));
  for (const item of foreignMatches(name)) item.traits.forEach((t) => traits.add(t));
  for (const [re, out] of CLAIMS) if (re.test(text)) out.forEach((t) => traits.delete(t));
  return traits;
}

/** Packaged foods whose recipe varies by brand: fine for some people, not for others. The user is asked to read the label. */
const VARIES: [Allergen, RegExp][] = [
  ["gluten", /\b(oats?|granola|muesli|sausages?|hotdog|luncheon meat|corned beef|stock|broth|bouillon|gravy|miso|worcestershire|rice wine|tamarind mix|curry paste|french fries|chocolate|malt|seasoning|marinade|dressing|imitation)\b/],
  ["dairy", /\b(bread|pandesal|breadcrumbs|crackers?|cakes?|cookies?|biscuits?|pancakes?|sausages?|hotdog|chocolate|curry roux|margarine|dressing|mashed)\b/],
  ["egg", /\b(pasta|spaghetti|noodles?|udon|bread|pandesal|breadcrumbs|cakes?|cookies?|ice cream|dressing|dumplings|wrappers?|surimi|crab sticks?)\b/],
  ["soy", /\b(bread|pandesal|breadcrumbs|sausages?|hotdog|luncheon meat|canned tuna|chocolate|stock|broth|bouillon|instant noodles|mayonnaise|margarine|worcestershire|tamarind mix|marinade|dressing)\b/],
  ["fish", /\b(curry paste|tamarind mix|dressing|seasoning)\b/],
  ["shellfish", /\b(curry paste|sambal|tamarind mix|dumplings|siomai|instant noodles|spring rolls?)\b/],
  ["peanut", /\b(chocolate|ice cream|granola|muesli|curry paste|cookies?|trail mix|mole)\b/],
  ["tree_nut", /\b(chocolate|ice cream|granola|muesli|cookies?|cakes?|korma|trail mix)\b/],
  ["sesame", /\b(bread|pandesal|breadcrumbs|buns?|crackers?|dumplings|gochujang|dressing|seasoning|teriyaki)\b/],
];

const ALLERGEN_KEYS = Object.keys(ALLERGENS) as Allergen[];
/** What people type instead of tapping the matching button. Broader than they may mean, on purpose. */
const TYPED: [RegExp, Allergen[]][] = [
  [/^(milk|lactose|cheese|butter|gatas)$/, ["dairy"]],
  [/^(eggs?|itlog)$/, ["egg"]],
  [/^(wheat|flour|bread|celiac|coeliac)$/, ["gluten"]],
  [/^(tree )?nuts?$/, ["tree_nut", "peanut"]],
  [/^(peanuts?|mani)$/, ["peanut"]],
  [/^(fish|isda)$/, ["fish"]],
  [/^seafoods?$/, ["fish", "shellfish"]],
  [/^(shrimps?|prawns?|crabs?|hipon|crustaceans?|molluscs?|mollusks?)$/, ["shellfish"]],
  [/^(soy|soya|soybeans?|soy sauce|toyo)$/, ["soy"]],
  [/^(sesame seeds?|linga)$/, ["sesame"]],
];
/** The same, in the app's other languages, for the words that name a whole group rather than one food. */
const TYPED_ABROAD: [string, Allergen[]][] = [
  ["lactosa|lacteos|lactose|laitages|produits laitiers|lait|laktose|milchprodukte|milch|lattosio|latticini|latte|laticinios|leite|leche|susu|produk susu|乳製品|牛乳|유제품|우유|乳制品|牛奶|الألبان|الحليب|حليب|दूध|डेयरी|นม|sữa", ["dairy"]],
  ["huevo|huevos|oeuf|oeufs|ei|eier|uovo|uova|ovo|ovos|telur|卵|たまご|달걀|계란|蛋|鸡蛋|البيض|بيض|अंडा|अंडे|ไข่|trứng", ["egg"]],
  ["trigo|ble|froment|weizen|grano|frumento|gandum|terigu|小麦|밀|밀가루|القمح|قمح|गेहूँ|गेहूं|ข้าวสาลี|lúa mì|bột mì|麸质|グルテン|글루텐|غلوتين|ग्लूटेन|กลูเตน", ["gluten"]],
  ["frutos secos|nueces|noix|fruits a coque|nusse|nuss|schalenfruchte|frutta a guscio|noci|castanhas|nozes|kacang|ナッツ|木の実|견과류|坚果|树坚果|المكسرات|مكسرات|मेवे|नट्स|ถั่ว|các loại hạt|hạt", ["tree_nut", "peanut"]],
  ["cacahuete|cacahuetes|cacahuate|cacahuates|mani|arachide|arachides|cacahuete|erdnuss|erdnusse|arachidi|amendoim|kacang tanah|ピーナッツ|落花生|땅콩|花生|الفول السوداني|मूँगफली|मूंगफली|ถั่วลิสง|đậu phộng|lạc", ["peanut"]],
  ["pescado|pez|poisson|fisch|pesce|peixe|ikan|魚|생선|鱼|السمك|سمك|मछली|ปลา|cá", ["fish"]],
  ["fruits de mer|meeresfruchte|frutti di mare|frutos do mar|makanan laut|シーフード|魚介|해산물|海鲜|المأكولات البحرية|समुद्री भोजन|อาหารทะเล|hải sản", ["fish", "shellfish"]],
  ["mariscos|marisco|crustaces|coquillages|crevette|crevettes|krebstiere|weichtiere|schalentiere|garnelen|crostacei|molluschi|gamberi|gambas|camaron|camarones|crustaceos|camarao|udang|kepiting|kerang|えび|エビ|海老|かに|カニ|甲殻類|貝類|새우|게|갑각류|조개|虾|蟹|贝类|甲壳类|القشريات|الروبيان|جمبري|झींगा|केकड़ा|กุ้ง|ปู|หอย|tôm|cua", ["shellfish"]],
  ["soja|soia|kedelai|大豆|대두|콩|الصويا|सोया|ถั่วเหลือง|đậu nành", ["soy"]],
  ["sesamo|sesame|sesam|gergelim|wijen|ごま|ゴマ|참깨|깨|芝麻|السمسم|तिल|งา|mè|vừng", ["sesame"]],
];
const ABROAD = new Map<string, Set<Allergen>>();
for (const [list, allergens] of TYPED_ABROAD) for (const w of list.split("|")) ABROAD.set(slug(w), new Set([...(ABROAD.get(slug(w)) ?? []), ...allergens]));
function typedAllergens(a: string): Allergen[] | undefined {
  // "Cacahuetes" and "ピーナッツ" are known names of peanut, so they mean what "peanut" means.
  const names = [slug(a), slug(resolveIngredient(a)?.name ?? "")];
  const found = [...names.flatMap((n) => TYPED.find(([re]) => re.test(n))?.[1] ?? []), ...(ABROAD.get(names[0]) ?? [])];
  return found.length ? [...new Set(found)] : undefined;
}
function readAllergies(allergies: string[]) {
  const known = new Set<Allergen>();
  const other: string[] = [];
  for (const a of allergies) {
    const typed = typedAllergens(a);
    if ((ALLERGEN_KEYS as string[]).includes(a)) known.add(a as Allergen);
    else if (typed) typed.forEach((t) => known.add(t));
    else if (slug(a)) other.push(a);
  }
  return { known, other };
}
/** Every spelling of a free-text allergy worth looking for: "strawberries" also finds "strawberry jam". */
const spellings = (a: string) => {
  const item = resolveIngredient(a);
  return [...new Set([slug(a), ingredientKey(a), ...(item ? item.aliases.map(slug) : [])])];
};

/** Ingredient names that conflict with the user's allergies (known allergens or free-text ones like "mango"). */
export function violatesAllergies(names: string[], allergies: string[]): string[] {
  const { known, other } = readAllergies(allergies);
  return names.filter((name) => {
    const traits = traitsOf(name);
    if ([...known].some((a) => traits.has(a))) return true;
    const text = ` ${slug(name)} `;
    const key = resolveIngredient(name)?.key;
    return other.some((a) => {
      const item = resolveIngredient(a);
      return spellings(a).some((w) => text.includes(` ${w}`)) || (!!item && (item.key === key || getCatalogItem(key ?? "")?.parent === item.key));
    });
  });
}

export function violatesDiet(names: string[], diets: string[]): string[] {
  return names.filter((name) => {
    const traits = traitsOf(name);
    return diets.some((d) => FORBIDDEN[d as Diet]?.some((t) => traits.has(t)));
  });
}

export const conflicts = (names: string[], prefs: { allergies: string[]; dietary: string[] }) => [
  ...new Set([...violatesAllergies(names, prefs.allergies), ...violatesDiet(names, prefs.dietary)]),
];

/**
 * Ingredients that passed the checks but that we can't vouch for: packaged foods that vary by brand, and
 * foods we don't recognise. Silence would look like an all-clear, so the recipe page lists these.
 */
export function needsLabelCheck(names: string[], prefs: { allergies: string[]; dietary: string[] }): string[] {
  if (!prefs.allergies.length && !prefs.dietary.length) return [];
  const watch = new Set<Allergen>([...readAllergies(prefs.allergies).known, ...(prefs.dietary.includes("gluten_free") ? ["gluten" as const] : []), ...(prefs.dietary.some((d) => d === "dairy_free" || d === "vegan") ? ["dairy" as const] : []), ...(prefs.dietary.includes("vegan") ? ["egg" as const] : [])]);
  const ruledOut = new Set(conflicts(names, prefs));
  return [...new Set(names)].filter((name) => {
    if (ruledOut.has(name)) return false;
    const known = resolveIngredient(name);
    if (!known && !traitsOf(name).size) return true;
    const text = `${slug(name)} ${known?.key ?? ""}`;
    return VARIES.some(([a, re]) => watch.has(a) && re.test(text));
  });
}

/**
 * Allergens mentioned in cooking steps that no listed ingredient accounts for, such as "add a splash of
 * fish sauce" when fish sauce isn't in the list. ("Add the noodles" is fine if rice noodles are listed.)
 */
export function unexplainedAllergens(instructions: string[], ingredientNames: string[], allergies: string[]): string[] {
  const listed = slug(ingredientNames.join(" "));
  const text = simplify(slug(instructions.join(" . ")));
  const { known, other } = readAllergies(allergies);
  const typed = other.filter((a) => spellings(a).some((w) => ` ${text} `.includes(` ${w}`)));
  return [...typed, ...[...known].filter((a) => {
    const re = WORDS.find(([t]) => t === a)![1];
    return [...text.matchAll(new RegExp(re, "g"))].some((m) => !listed.includes(m[0].replace(/s$/, "")));
  })];
}

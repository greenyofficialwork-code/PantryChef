/**
 * The ingredient catalog: the single source of truth for names, aliases (English and Filipino),
 * categories, default units, typical shelf life and allergens. Matching a recipe to a pantry works
 * by resolving both sides to a catalog key, so "bawang", "Garlic cloves" and "garlic" are one thing.
 */
export const CATEGORIES = {
  meat: "Meat & poultry",
  seafood: "Seafood",
  vegetables: "Vegetables",
  fruits: "Fruits",
  dairy: "Dairy",
  eggs: "Eggs",
  grains: "Rice & grains",
  pasta: "Pasta & noodles",
  spices: "Herbs & spices",
  sauces: "Sauces & condiments",
  baking: "Baking",
  canned: "Canned goods",
  frozen: "Frozen foods",
  other: "Other",
} as const;
export type Category = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [Category, ...Category[]];

export const ALLERGENS = {
  gluten: "Gluten / wheat",
  dairy: "Dairy",
  egg: "Egg",
  fish: "Fish",
  shellfish: "Shellfish",
  peanut: "Peanut",
  tree_nut: "Tree nuts",
  soy: "Soy",
  sesame: "Sesame",
} as const;
export type Allergen = keyof typeof ALLERGENS;

export type Trait = Allergen | "meat" | "pork" | "beef" | "alcohol" | "animal" | "high_carb";

export interface CatalogItem {
  key: string;
  name: string;
  category: Category;
  unit: string;
  /** Typical days it keeps when stored properly; null when it is shelf-stable. */
  shelfDays: number | null;
  aliases: string[];
  /** A more general catalog key this item satisfies ("chicken thigh" satisfies "chicken"). */
  parent: string | null;
  traits: Trait[];
}

// name | unit | shelf days | aliases | parent | traits
const RAW: Record<Category, string> = {
  meat: `
Chicken|g|2|manok,whole chicken,chicken pieces||meat
Chicken breast|g|2|pitso ng manok,chicken breast fillet|chicken|meat
Chicken thigh|g|2|hita ng manok,chicken thigh fillet|chicken|meat
Chicken wings|g|2|pakpak ng manok|chicken|meat
Chicken drumstick|g|2|chicken leg,drumstick|chicken|meat
Ground chicken|g|2|giniling na manok,minced chicken|chicken|meat
Pork|g|3|baboy,pork shoulder,kasim,pigue||meat,pork
Pork belly|g|3|liempo|pork|meat,pork
Pork chop|g|3|porkchop|pork|meat,pork
Ground pork|g|2|giniling na baboy,giniling,minced pork|pork|meat,pork
Pork ribs|g|3|spareribs,tadyang|pork|meat,pork
Beef|g|3|baka,beef chuck,stewing beef||meat,beef
Ground beef|g|2|giniling na baka,minced beef|beef|meat,beef
Beef sirloin|g|3|sirloin,beef strips,thinly sliced beef|beef|meat,beef
Beef shank|g|3|bulalo|beef|meat,beef
Bacon|g|7|||meat,pork
Ham|g|5|hamon||meat,pork
Hotdog|pcs|10|hot dog,frankfurter||meat,pork
Sausage|pcs|4|longganisa,longanisa,chorizo||meat,pork
Turkey|g|2|||meat
Duck|g|2|itik,bibe||meat`,
  seafood: `
Fish|g|2|isda,white fish,fish fillet||fish,animal
Tilapia|g|2||fish|fish,animal
Bangus|g|2|milkfish|fish|fish,animal
Salmon|g|2|salmon fillet|fish|fish,animal
Tuna|g|2|fresh tuna,tuna steak|fish|fish,animal
Shrimp|g|2|hipon,prawn,prawns||shellfish,animal
Squid|g|2|pusit,calamari||shellfish,animal
Mussels|g|2|tahong||shellfish,animal
Clams|g|2|halaan,tulya||shellfish,animal
Crab|g|2|alimango,alimasag||shellfish,animal`,
  vegetables: `
Onion|pcs|30|sibuyas,red onion,white onion,yellow onion||
Garlic|clove|60|bawang,garlic clove||
Ginger|g|21|luya||
Tomato|pcs|7|kamatis||
Potato|pcs|30|patatas||high_carb
Sweet potato|pcs|21|kamote,camote||high_carb
Carrot|pcs|21|karot||
Cabbage|g|14|repolyo,green cabbage||
Napa cabbage|g|10|pechay baguio,wombok,chinese cabbage||
Bok choy|g|5|pechay,pak choi||
Spinach|g|5|kangkong,water spinach||
Eggplant|pcs|7|talong,aubergine||
Bitter melon|pcs|7|ampalaya,bitter gourd||
Squash|g|14|kalabasa,pumpkin,butternut squash||
String beans|g|7|sitaw,green beans,long beans||
Okra|pcs|5|||
Bell pepper|pcs|10|red bell pepper,green bell pepper,capsicum||
Chili|pcs|14|siling labuyo,bird's eye chili,chili pepper,siling haba,green chili||
Spring onion|stalk|7|scallion,green onion,sibuyas na mura,dahon ng sibuyas||
Celery|stalk|14|kintsay||
Broccoli|g|7|||
Cauliflower|g|7|||
Lettuce|g|5|letsugas||
Cucumber|pcs|7|pipino||
Mushroom|g|5|kabute,button mushroom,shiitake mushroom||
Radish|g|14|labanos,daikon||
Bean sprouts|g|3|togue,toge||
Zucchini|pcs|7|courgette||
Corn|pcs|5|mais||high_carb
Green papaya|g|7|papaya,hilaw na papaya||
Chayote|pcs|14|sayote||
Moringa leaves|g|3|malunggay||
Tofu|g|7|tokwa,firm tofu||soy
Kimchi|g|60|||fish,shellfish,animal`,
  fruits: `
Banana|pcs|5|saging,saba||high_carb
Mango|pcs|5|mangga||
Apple|pcs|30|mansanas||
Orange|pcs|21|dalandan||
Lemon|pcs|21|||
Lime|pcs|21|||
Calamansi|pcs|14|kalamansi,philippine lime||
Pineapple|g|5|pinya||
Avocado|pcs|4|abokado||
Strawberry|g|4|||
Grapes|g|7|ubas||
Watermelon|g|5|pakwan||
Coconut|pcs|7|niyog,buko||`,
  dairy: `
Milk|ml|7|gatas,fresh milk,whole milk||dairy,animal
Butter|g|60|mantikilya,unsalted butter,salted butter||dairy,animal
Cheese|g|21|keso,cheddar,cheddar cheese,quickmelt cheese||dairy,animal
Mozzarella|g|14|mozzarella cheese|cheese|dairy,animal
Parmesan|g|60|parmesan cheese,grated parmesan|cheese|dairy,animal
Cream cheese|g|14|||dairy,animal
Yogurt|g|14|greek yogurt,plain yogurt||dairy,animal
Heavy cream|ml|7|cream,all-purpose cream,all purpose cream,whipping cream,nestle cream||dairy,animal`,
  eggs: `
Egg|pcs|28|itlog,large egg,chicken egg||egg,animal
Quail egg|pcs|21|itlog ng pugo||egg,animal
Salted egg|pcs|30|itlog na maalat,itlog na pula||egg,animal`,
  grains: `
Rice|g||bigas,white rice,jasmine rice,uncooked rice,steamed rice||high_carb
Cooked rice|g|3|kanin,leftover rice,day-old rice|rice|high_carb
Brown rice|g|180||rice|high_carb
Glutinous rice|g||malagkit,sticky rice||high_carb
Oats|g|180|rolled oats,oatmeal||high_carb
Quinoa|g||||high_carb
Bread|slice|5|tinapay,sliced bread,loaf bread,tasty||gluten,high_carb
Pandesal|pcs|3|bread roll|bread|gluten,high_carb
Tortilla|pcs|14|flour tortilla||gluten,high_carb
Mung beans|g||munggo,monggo,mung bean||high_carb`,
  pasta: `
Pasta|g||penne,macaroni,fusilli||gluten,high_carb
Spaghetti|g||spaghetti noodles,linguine,fettuccine|pasta|gluten,high_carb
Egg noodles|g||pancit canton noodles,pancit canton,canton noodles,lo mein||gluten,egg,high_carb
Rice noodles|g||bihon,pancit bihon,rice vermicelli,bihon noodles||high_carb
Glass noodles|g||sotanghon,dangmyeon,sweet potato noodles||high_carb
Instant noodles|pack||ramen,instant ramen||gluten,high_carb
Udon|g|30|udon noodles||gluten,high_carb`,
  spices: `
Salt|tsp||asin,sea salt,kosher salt,table salt||
Black pepper|tsp||paminta,ground black pepper,pepper,ground pepper,peppercorns,whole peppercorns,black peppercorns,pamintang buo||
Bay leaf|pcs||bay leaves,laurel,dahon ng laurel,dried bay leaves||
Paprika|tsp||||
Chili flakes|tsp||red pepper flakes,crushed red pepper||
Chili powder|tsp||||
Gochugaru|tbsp||korean chili flakes||
Cumin|tsp||ground cumin||
Turmeric|tsp||luyang dilaw,ground turmeric||
Curry powder|tbsp||curry||
Oregano|tsp||dried oregano||
Basil|g|5|fresh basil,balanoy,dried basil||
Thyme|tsp||dried thyme||
Rosemary|tsp||||
Parsley|g|7|fresh parsley,dried parsley||
Cilantro|g|7|wansoy,coriander leaves,fresh coriander||
Lemongrass|stalk|14|tanglad||
Cinnamon|tsp||ground cinnamon||
Annatto|tsp||atsuete,achuete,annatto powder||
Garlic powder|tsp||||
Onion powder|tsp||||
Five spice|tsp||five-spice powder,chinese five spice||
Sesame seeds|tbsp||linga,toasted sesame seeds||sesame`,
  sauces: `
Soy sauce|tbsp||toyo,light soy sauce,dark soy sauce||soy,gluten
Vinegar|tbsp||suka,white vinegar,cane vinegar,apple cider vinegar,rice vinegar||
Fish sauce|tbsp||patis||fish,animal
Oyster sauce|tbsp|180|||shellfish,animal,gluten,soy
Shrimp paste|tbsp|180|bagoong,bagoong alamang||shellfish,fish,animal
Tomato sauce|ml|7|marinara sauce,spaghetti sauce||
Banana ketchup|tbsp|180|ketchup,tomato ketchup,catsup||
Hot sauce|tsp||sriracha,tabasco||
Mayonnaise|tbsp|60|mayo||egg,animal
Mustard|tsp|180|dijon mustard||
Gochujang|tbsp|180|korean chili paste||soy,gluten
Miso|tbsp|180|miso paste||soy
Mirin|tbsp||||alcohol
Rice wine|tbsp||shaoxing wine,sake,cooking wine||alcohol
Hoisin sauce|tbsp|180|||soy,gluten
Worcestershire sauce|tbsp|||| fish,animal
Cooking oil|tbsp||mantika,vegetable oil,canola oil,oil,neutral oil,sunflower oil||
Olive oil|tbsp||extra virgin olive oil|cooking oil|
Sesame oil|tsp||toasted sesame oil||sesame
Peanut butter|tbsp|180|||peanut
Honey|tbsp||pulot||animal
Chicken stock|ml|5|chicken broth,sabaw ng manok||meat
Beef stock|ml|5|beef broth||meat,beef
Vegetable stock|ml|5|vegetable broth||
Tamarind mix|pack||sinigang mix,sampalok,tamarind,tamarind soup base||
Curry roux|g||japanese curry roux,curry cubes||gluten,soy`,
  baking: `
Flour|g||harina,all-purpose flour,all purpose flour,plain flour||gluten,high_carb
Cornstarch|tbsp||corn starch,gawgaw,cornflour||high_carb
Sugar|tbsp||asukal,white sugar,granulated sugar||high_carb
Brown sugar|tbsp||asukal na pula,pulang asukal|sugar|high_carb
Baking powder|tsp||||
Baking soda|tsp||||
Yeast|tsp||instant yeast,active dry yeast||
Vanilla extract|tsp||vanilla||
Cocoa powder|tbsp||kakaw,cacao||
Chocolate chips|g||chocolate,dark chocolate||dairy
Breadcrumbs|g||panko,bread crumbs||gluten,high_carb`,
  canned: `
Canned tuna|can||tuna in oil,tuna flakes||fish,animal
Sardines|can||sardinas,canned sardines||fish,animal
Corned beef|can||||meat,beef
Luncheon meat|can||spam||meat,pork
Coconut milk|ml||gata,coconut cream,kakang gata||
Canned tomatoes|can||crushed tomatoes,diced tomatoes||
Tomato paste|tbsp||||
Condensed milk|ml||sweetened condensed milk||dairy,animal
Evaporated milk|ml||evap,evaporada||dairy,animal
Canned corn|can||corn kernels,sweet corn||high_carb
Chickpeas|can||garbanzos,garbanzo beans||
Kidney beans|can||red beans,black beans||
Liver spread|can||liver pate||meat,pork,gluten`,
  frozen: `
Frozen peas|g|240|green peas,peas,gisantes||
Mixed vegetables|g|240|frozen vegetables,frozen mixed vegetables||
French fries|g|240|frozen fries||high_carb
Dumplings|pcs|120|gyoza,siomai,mandu||meat,pork,gluten,soy
Spring roll wrapper|pcs|120|lumpia wrapper,lumpia wrappers||gluten
Ice cream|ml|120|sorbetes||dairy,animal
Frozen berries|g|240|||`,
  other: `
Water|ml||tubig,hot water,cold water,warm water,boiling water||
Peanuts|g|180|mani||peanut
Almonds|g|180|||tree_nut
Cashews|g|180|kasuy||tree_nut
Walnuts|g|180|||tree_nut
Raisins|g|180|pasas||
Nori|pcs||seaweed||
Coffee|g||kape||
Tea|pcs||tsaa||
Wine|ml|5|red wine,white wine||alcohol
Beer|ml||||alcohol,gluten`,
};

export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const CATALOG: CatalogItem[] = (Object.entries(RAW) as [Category, string][]).flatMap(([category, block]) =>
  block
    .trim()
    .split("\n")
    .map((line) => {
      const [name, unit, shelf, aliases, parent, traits] = line.split("|").map((p) => p.trim());
      return {
        key: slug(name),
        name,
        category,
        unit,
        shelfDays: shelf ? Number(shelf) : null,
        aliases: aliases ? aliases.split(",") : [],
        parent: parent || null,
        traits: (traits ? traits.split(",").map((t) => t.trim()) : []) as Trait[],
      };
    }),
);

const BY_KEY = new Map(CATALOG.map((c) => [c.key, c]));
const BY_NAME = new Map<string, CatalogItem>();
for (const c of CATALOG) BY_NAME.set(c.key, c);
for (const c of CATALOG) for (const a of c.aliases) if (!BY_NAME.has(slug(a))) BY_NAME.set(slug(a), c);

export const getCatalogItem = (key: string) => BY_KEY.get(key);

/** Words that describe preparation or packaging, never the identity of the ingredient. */
const DESCRIPTORS = new Set(
  ("fresh frozen chopped minced sliced diced crushed peeled grated shredded cubed whole large small medium ripe raw dried cooked boneless skinless " +
    "skin on thinly finely roughly cut into pieces strips cubes optional organic lean extra plain a of for the to taste and piece fillet fillets " +
    "leftover softened melted beaten room temperature").split(" "),
);

function singular(word: string) {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 4 && /(sh|ch|x|o)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !/(ss|us)$/.test(word)) return word.slice(0, -1);
  return word;
}

function lookup(words: string[]) {
  const phrase = words.join(" ");
  return BY_NAME.get(phrase) ?? BY_NAME.get([...words.slice(0, -1), singular(words.at(-1) ?? "")].join(" "));
}

/** Resolve free text to a catalog item, or null when it is not something we know. */
export function resolveIngredient(name: string): CatalogItem | null {
  const words = slug(name.replace(/\(.*?\)/g, " ")).split(" ").filter(Boolean);
  if (!words.length) return null;
  const exact = lookup(words);
  if (exact) return exact;
  const core = words.filter((w) => !DESCRIPTORS.has(w));
  return core.length ? (lookup(core) ?? null) : null;
}

/** Stable identity for an ingredient: a catalog key, or the cleaned-up name when it is not in the catalog. */
export function ingredientKey(name: string): string {
  const item = resolveIngredient(name);
  if (item) return item.key;
  const words = slug(name.replace(/\(.*?\)/g, " ")).split(" ").filter((w) => w && !DESCRIPTORS.has(w));
  return (words.length ? words.map(singular).join(" ") : slug(name) || name.toLowerCase().trim()).slice(0, 80);
}

/** True when having `have` satisfies a recipe that calls for `need`. */
export function keyMatches(need: string, have: string): boolean {
  if (need === have) return true;
  return BY_KEY.get(have)?.parent === need || BY_KEY.get(need)?.parent === have;
}

export function searchCatalog(query: string, limit = 8): CatalogItem[] {
  const q = slug(query);
  if (!q) return [];
  const exact = resolveIngredient(query); // Also catches plurals and "minced garlic".
  const scored: [number, CatalogItem][] = [];
  for (const item of CATALOG) {
    let best = item === exact ? 0 : Infinity;
    [item.key, ...item.aliases.map(slug)].forEach((n, i) => {
      const alias = i ? 0.5 : 0;
      if (n === q) best = Math.min(best, alias);
      else if (n.startsWith(q)) best = Math.min(best, 1 + alias);
      else if (n.includes(" " + q)) best = Math.min(best, 2 + alias);
      else if (q.length > 2 && n.includes(q)) best = Math.min(best, 3 + alias);
    });
    if (best < Infinity) scored.push([best, item]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, limit).map((s) => s[1]);
}

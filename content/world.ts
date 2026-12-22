/**
 * Starting content for the countries and cuisines tables. The app never reads this file: `content/seed.ts` turns it into
 * a migration, and from then on administrators edit the database.
 */
export const REGIONS: [code: string, name: string, countries: string][] = [
  ["southeast-asia", "Southeast Asia", "BN KH ID LA MY MM PH SG TH TL VN"],
  ["east-asia", "East Asia", "CN HK JP KP KR MO MN TW"],
  ["south-asia", "South Asia", "AF BD BT IN MV NP PK LK"],
  ["central-asia", "Central Asia", "KZ KG TJ TM UZ"],
  ["middle-east", "Middle East", "BH IR IQ IL JO KW LB OM PS QA SA SY AE YE"],
  ["europe", "Europe", "AD AL AM AT AX AZ BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GE GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM TR UA VA XK"],
  ["africa", "Africa", "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW"],
  ["north-america", "North America", "BM CA GL MX PM US"],
  ["central-america", "Central America", "BZ CR GT HN NI PA SV"],
  ["south-america", "South America", "AR BO BR CL CO EC FK GF GY PE PY SR UY VE"],
  ["caribbean", "Caribbean", "AG AI AW BB BL BQ BS CU CW DM DO GD GP HT JM KN KY LC MF MQ MS PR SX TC TT VC VG VI"],
  ["oceania", "Oceania", "AS AU CC CK CX FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS"],
];

/** country | cuisine name | what to expect | local and regional traditions, separated by ";" */
export const CUISINES = `
PH|Filipino|Sour, salty and savoury dishes built around rice, with vinegar, calamansi, soy sauce and fermented fish or shrimp.|Ilocos;Bicol;Visayas;Kapampangan;Mindanao
KR|Korean|Rice, soup and many small side dishes, seasoned with fermented chili and soybean pastes, garlic and sesame.|Jeolla;Gyeongsang;Seoul;Jeju
JP|Japanese|Clean flavours that start with dashi, soy sauce, miso and mirin, and follow the seasons closely.|Kansai;Kanto;Hokkaido;Kyushu;Okinawa
CN|Chinese|Many distinct regional kitchens that share the wok, the steamer and a careful balance of textures.|Sichuan;Guangdong;Hunan;Jiangsu;Shandong;Xinjiang
IT|Italian|A few good ingredients treated simply. What is on the table changes completely from region to region.|Sicily;Emilia-Romagna;Campania;Lombardy;Lazio;Puglia
US|American|A meeting of Indigenous, European, African, Latin American and Asian cooking, with strong regional identities.|The South;New England;Southwest;Louisiana;Midwest
TH|Thai|Hot, sour, salty and sweet in the same bite, with fish sauce, lime, palm sugar and fresh herbs.|Isan;Northern;Central;Southern
VN|Vietnamese|Fresh herbs, rice noodles and fish sauce, with light broths and plenty of raw vegetables.|Hanoi and the north;Hue and the centre;Saigon and the south
ID|Indonesian|Spice pastes, coconut, sweet soy sauce and sambal, across thousands of islands with their own cooking.|Java;Padang;Bali;Sulawesi
MY|Malaysian|Malay, Chinese, Indian and Peranakan cooking side by side, rich in coconut, chili and shrimp paste.|Penang;Kelantan;Sarawak;Melaka
SG|Singaporean|Hawker cooking shaped by Chinese, Malay, Indian and Peranakan communities.|Hainanese;Peranakan;Malay;Indian
IN|Indian|Layered whole and ground spices, pulses, breads and rice. Regional kitchens differ as much as countries do.|Punjab;Bengal;Kerala;Gujarat;Tamil Nadu;Goa
PK|Pakistani|Slow-cooked meat, wheat breads, rice and warm spices, with strong regional grilling traditions.|Punjab;Sindh;Khyber Pakhtunkhwa;Balochistan
BD|Bangladeshi|Rice, freshwater fish, lentils and mustard oil, with generous use of green chili.|Dhaka;Chittagong;Sylhet
NP|Nepali|Lentils, rice and greens every day, with buckwheat, dumplings and fermented vegetables in the hills.|Newar;Thakali;Terai
LK|Sri Lankan|Rice with several curries at once, coconut in most of them, and roasted spice blends.|Jaffna;Southern coast;Hill country
AF|Afghan|Fragrant rice, grilled meat, flatbreads and yogurt, scented with cardamom and dried fruit.|
UZ|Uzbek|Rice pilafs cooked in huge pots, hand-pulled noodles, breads and lamb.|Tashkent;Samarkand;Fergana
LB|Lebanese|Olive oil, lemon, herbs, pulses and grilled meat, often served as many small plates.|
IR|Iranian|Herbs by the bunch, saffron, dried limes and rice cooked for its crisp golden base.|Gilan;Isfahan;Khuzestan
FR|French|Careful technique with butter, wine, stock and fresh produce, and very different regional traditions.|Provence;Brittany;Alsace;Burgundy;Normandy
ES|Spanish|Olive oil, garlic, smoked paprika, seafood and cured pork, eaten late and often shared.|Andalusia;Catalonia;Basque Country;Galicia;Valencia
DE|German|Hearty soups, breads, sausages, potatoes and cabbage, with a strong baking tradition.|Bavaria;Swabia;Saxony;Rhineland
GR|Greek|Olive oil, lemon, oregano, vegetables and pulses, with seafood on the coast and lamb inland.|Crete;Macedonia;Cyclades
PT|Portuguese|Salt cod, olive oil, greens, pork and shellfish, with sweets rich in egg yolk.|Alentejo;Minho;Algarve;Madeira
GB|British|Pies, roasts, stews and puddings, now joined by dishes from across the Commonwealth.|Scotland;Wales;Northern Ireland;Cornwall;Yorkshire
IE|Irish|Potatoes, lamb, dairy, seafood and soda bread, cooked plainly and well.|
NL|Dutch|Mashed vegetable dishes, dairy, fish and baking, with a long Indonesian influence.|
CH|Swiss|Cheese, potatoes and cured meats, drawing on German, French and Italian neighbours.|German-speaking;French-speaking;Ticino
SE|Swedish|Pickled and cured fish, potatoes, berries, dill and cream.|
NO|Norwegian|Cold-water fish, potatoes, dairy and preserving methods built for long winters.|
PL|Polish|Soups, dumplings, cabbage, mushrooms, dill and soured dairy.|Silesia;Podhale;Masovia
TR|Turkish|Grilled meat, yogurt, bulgur, aubergine and pulses, between Mediterranean and Central Asian traditions.|Aegean;Black Sea;Southeastern Anatolia
CA|Canadian|Indigenous, French and British roots with cooking from everywhere else, and strong regional produce.|Quebec;Maritimes;Prairies
MX|Mexican|Corn, beans, chilies and tomatoes, with sauces that can take days and street food that takes minutes.|Oaxaca;Yucatan;Puebla;Jalisco;Baja California
CR|Costa Rican|Rice and beans, plantain, fresh vegetables and mild seasoning.|
SV|Salvadoran|Stuffed corn cakes, beans, cheese and pickled cabbage.|
BR|Brazilian|Beans, rice, cassava, coconut and grilled meat, mixing Indigenous, African and Portuguese cooking.|Bahia;Minas Gerais;Amazon;Rio Grande do Sul
AR|Argentinian|Beef over embers, empanadas and herb sauces, with a deep Italian influence.|Pampas;Northwest;Patagonia
CO|Colombian|Corn cakes, beans, plantain, soups and tropical fruit.|Antioquia;Caribbean coast;Bogota
PE|Peruvian|Potatoes, corn, chilies and seafood, with strong Chinese and Japanese influences.|Coast;Andes;Amazon
CL|Chilean|Seafood, corn, beans, squash and potatoes, with bread at every meal.|
VE|Venezuelan|Corn flour cakes, black beans, plantain and shredded beef.|
NG|Nigerian|Rice, yam, beans and leafy stews with palm oil, tomato, pepper and smoked fish.|Yoruba;Igbo;Hausa
ET|Ethiopian|Spiced stews served on a sour flatbread and eaten by hand, with many meatless days.|
ZA|South African|Grilled meat, maize porridge, curries and spicy relishes from many communities.|Cape Malay;Zulu;Durban Indian
MA|Moroccan|Slow-cooked stews, couscous, preserved lemon, olives and warm spice blends.|Fez;Marrakesh;Atlas
EG|Egyptian|Fava beans, lentils, rice, garlic and cumin, with flatbread at every meal.|
GH|Ghanaian|Beans, plantain, rice and fermented corn, with tomato, ginger and chili.|Ashanti;Northern;Coastal
KE|Kenyan|Maize porridge, greens, beans and grilled meat, with Indian Ocean spices on the coast.|Swahili coast;Rift Valley
SN|Senegalese|Rice, fish, onions, lemon, mustard and peanuts, usually shared from one bowl.|
AU|Australian|Seafood, grilled meat, baking and native ingredients, shaped by migrants from Asia and the Mediterranean.|
NZ|New Zealand|Lamb, seafood, sweet potato and dairy, with Māori earth-oven cooking.|
FJ|Fijian|Coconut, fish, taro and cassava, with a large Indo-Fijian curry tradition.|
WS|Samoan|Taro, coconut, fish and pork, often cooked over hot stones.|
JM|Jamaican|Allspice, thyme, Scotch bonnet and coconut, with jerk grilling and slow stews.|
CU|Cuban|Garlic, cumin, sour orange, rice and black beans, with slow-cooked meat.|
DO|Dominican|Mashed plantain, rice, beans and stewed meat.|
TT|Trinidadian|Curries, flatbreads, callaloo and pepper sauce, mixing Indian, African and Creole cooking.|Tobago
HT|Haitian|Rice and beans, fried pork, plantain and a sharp pickled cabbage relish.|
`.trim();

export const COOKBOOKS: { slug: string; title: string; country?: string; region?: string; about: string; background: string; cuisines: string[] }[] = [
  { slug: "filipino-home-cooking", title: "Filipino Home Cooking", country: "PH", about: "Weeknight dishes to eat with plenty of rice.", background: "Vinegar, salt and sour fruit kept food safe long before refrigeration, and those flavours still lead Filipino home cooking.", cuisines: ["Filipino"] },
  { slug: "japanese-home-cooking", title: "Japanese Home Cooking", country: "JP", about: "Quiet, quick dishes built on dashi, soy sauce and miso.", background: "A home meal is usually rice, soup and a few small dishes, each cooked with one clear method.", cuisines: ["Japanese"] },
  { slug: "korean-everyday-meals", title: "Korean Everyday Meals", country: "KR", about: "Fast, bold dishes for one pan and a bowl of rice.", background: "Fermented vegetables, chili paste and soybean paste keep for months, so everyday meals come together quickly.", cuisines: ["Korean"] },
  { slug: "italian-family-table", title: "Italian Family Table", country: "IT", about: "Pasta and soup from a short shopping list.", background: "Much of Italian home cooking began as thrift: stale bread, beans, pasta and whatever the garden gave.", cuisines: ["Italian"] },
  { slug: "south-asian-kitchen", title: "South Asian Kitchen", region: "south-asia", about: "Lentils, vegetables and curries from five countries.", background: "Blooming spices in hot fat links these kitchens. The spices, fats and grains change with every border and region.", cuisines: ["Indian", "Pakistani", "Bangladeshi", "Nepali", "Sri Lankan"] },
  { slug: "southeast-asian-street-and-home", title: "Southeast Asian Street and Home", region: "southeast-asia", about: "Hot, sour, salty and sweet, mostly in under 40 minutes.", background: "Market stalls and home kitchens share the same pantry here: rice, fish sauce or soy, chili, lime and herbs.", cuisines: ["Thai", "Vietnamese", "Indonesian", "Malaysian", "Singaporean"] },
  { slug: "latin-american-kitchen", title: "Latin American Kitchen", about: "Corn, beans, plantain and chilies from Mexico to Chile.", background: "Corn, beans, squash, potatoes and chilies were grown in the Americas for thousands of years and remain the base of daily food.", cuisines: ["Mexican", "Costa Rican", "Salvadoran", "Brazilian", "Argentinian", "Colombian", "Peruvian", "Chilean", "Venezuelan"] },
  { slug: "mediterranean-cooking", title: "Mediterranean Cooking", about: "Olive oil, lemon, pulses and vegetables around one sea.", background: "Similar climates gave these coasts a shared pantry, which each country cooks in its own way.", cuisines: ["Italian", "Spanish", "Greek", "Turkish", "Lebanese", "Moroccan", "Egyptian", "French", "Portuguese"] },
  { slug: "cooking-across-africa", title: "Cooking Across Africa", region: "africa", about: "Eight dishes from eight very different kitchens.", background: "Africa has more than fifty countries and no single cuisine. This book is a first taste, not a summary.", cuisines: ["Nigerian", "Ethiopian", "South African", "Moroccan", "Egyptian", "Ghanaian", "Kenyan", "Senegalese"] },
  { slug: "northern-european-comfort", title: "Northern European Comfort", region: "europe", about: "Soups, stews and potatoes for cold evenings.", background: "Short summers made keeping crops such as potatoes, cabbage, oats and dried peas the centre of the table.", cuisines: ["British", "Irish", "German", "Dutch", "Swiss", "Swedish", "Norwegian", "Polish"] },
  { slug: "caribbean-kitchen", title: "Caribbean Kitchen", region: "caribbean", about: "Rice, beans, plantain and allspice, island by island.", background: "Indigenous, African, European, Indian and Chinese cooks all shaped these kitchens.", cuisines: ["Jamaican", "Cuban", "Dominican", "Trinidadian", "Haitian"] },
  { slug: "pacific-table", title: "Pacific Table", region: "oceania", about: "Coconut, fish, sweet potato and a famous biscuit.", background: "Root vegetables, coconut and the sea fed the islands for centuries. Later arrivals brought noodles, curry and baking.", cuisines: ["Australian", "New Zealand", "Fijian", "Samoan"] },
];

/** Notes for ingredients people often meet for the first time: key | countries | description | swaps */
export const INGREDIENT_NOTES = `
calamansi|PH|A small, very sour citrus with an orange-like scent.|Lime with a little orange or mandarin juice
shrimp paste|PH,ID,MY,TH|Salted, fermented shrimp. Strong when raw, savoury once fried.|Fish sauce, though the flavour is thinner
ube|PH|A purple yam with a mild, nutty sweetness, used mostly in desserts.|Taro or purple sweet potato
pandan|PH,TH,ID,MY|Long leaves that scent rice and sweets. Remove before eating.|A little vanilla, for a different aroma
moringa leaves|PH,IN|Small, slightly bitter leaves added to soups at the end.|Spinach
banana blossom|PH,VN,TH|The flower of the banana plant, shredded and cooked or eaten in salads.|Artichoke hearts
miso|JP|Fermented soybean paste. Lighter pastes are milder and sweeter.|Doenjang, which is stronger
mirin|JP|Sweet rice wine for glazes and broths.|Rice wine with a little sugar
dashi|JP|A light stock, usually from kelp and dried bonito, so it contains fish.|Kelp and dried mushroom stock for a fish-free version
nori|JP,KR|Dried sheets of seaweed.|
soba|JP|Buckwheat noodles. Most brands also contain wheat.|Whole-wheat spaghetti
matcha|JP|Finely ground green tea.|
gochujang|KR|Thick fermented chili paste, sweet and savoury.|Chili paste, miso and a little sugar
doenjang|KR|Fermented soybean paste, saltier and deeper than miso.|Miso, using a little more
kimchi|KR|Fermented vegetables, most often napa cabbage. Many contain fish or shrimp.|
gochugaru|KR|Coarse, fruity Korean chili flakes.|Mild chili flakes with paprika
perilla leaves|KR,JP|Broad leaves with a minty, anise-like flavour.|Mint with basil
garam masala|IN,PK,BD,NP|A warm spice blend, usually added near the end.|Cumin, coriander, cardamom and cinnamon
turmeric|IN|An earthy, bright yellow root, mostly used ground.|
ghee|IN,PK|Butter cooked until the milk solids brown and are strained out. Still dairy.|Neutral oil for dairy-free cooking
paneer|IN|Fresh, firm cheese that holds its shape when fried.|Firm tofu
curry leaves|IN,LK|Fresh leaves fried in oil to release their scent. Not related to curry powder.|No close match; leave them out
masa harina|MX|Flour from corn treated with lime, for tortillas and tamales.|No substitute: plain cornmeal won't hold together
tomatillo|MX|A small, tart, green fruit in a papery husk.|Green tomatoes with lime juice
chipotle|MX|Smoked, dried jalapeño.|Smoked paprika with chili
poblano pepper|MX|A large, mild, dark green chili.|Green bell pepper with a little chili
parmesan|IT|Hard, aged cow's milk cheese. The Italian original is made with animal rennet.|Pecorino, which is saltier
arborio rice|IT|Short, starchy rice that makes risotto creamy.|Any short-grain rice
pecorino|IT|Hard sheep's milk cheese, saltier than Parmesan.|Parmesan
semolina|IT,MA,IN|Coarse durum wheat flour. Contains gluten.|
masarepa|CO,VE|Pre-cooked corn flour for arepas.|No substitute: masa harina and cornmeal behave differently
berbere|ET|A hot Ethiopian spice blend with chili and warm spices.|Paprika, chili, ginger, cardamom and allspice
plantain|GH,DO,CO,CR|A starchy banana that needs cooking.|Unripe banana
harissa|TN,MA|North African chili and garlic paste.|Chili paste with cumin
preserved lemon|MA|Lemons cured in salt. Use the rind.|Lemon zest with a pinch of salt
allspice|JM|Dried berries that taste of cloves, cinnamon and nutmeg.|Those three spices mixed
scotch bonnet|JM,TT,NG|A very hot, fruity chili. Wear gloves to cut it.|Habanero
palm oil|NG,GH|Red oil with a strong savoury flavour.|Neutral oil with a little paprika, for colour
`.trim();

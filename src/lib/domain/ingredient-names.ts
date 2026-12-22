/**
 * Everyday ingredient names in other languages, so people can type and read their own words. Allergens are covered first.
 * One row per catalog item: key, then one column per language. "/" separates alternatives; the first is the one shown.
 */
const LANGS = ["es", "fr", "de", "it", "ja", "ko", "zh", "ar", "pt", "hi", "id", "th", "vi"];
const ROWS = `
milk|leche|lait|Milch|latte|牛乳/ミルク|우유|牛奶|حليب/لبن|leite|दूध|susu|นม/นมสด|sữa/sữa tươi
butter|mantequilla/manteca|beurre|Butter|burro|バター|버터|黄油/奶油/牛油|زبدة|manteiga|मक्खन|mentega|เนย|bơ lạt
cheese|queso|fromage|Käse|formaggio|チーズ|치즈|奶酪/芝士/起司|جبن/جبنة|queijo|चीज़/पनीर चीज़|keju|ชีส/เนยแข็ง|phô mai
heavy cream|nata/crema de leche|crème/crème fraîche|Sahne|panna|生クリーム|생크림|淡奶油/鲜奶油|كريمة/قشطة|creme de leite/natas|क्रीम/मलाई|krim|ครีม|kem tươi
yogurt|yogur|yaourt|Joghurt|yogurt bianco|ヨーグルト|요구르트/요거트|酸奶|زبادي|iogurte|दही|yoghurt|โยเกิร์ต|sữa chua
ghee|mantequilla clarificada|beurre clarifié|Butterschmalz|burro chiarificato|ギー|기버터|酥油|سمن|manteiga clarificada|घी|minyak samin|เนยใส|bơ ghee
paneer|queso paneer|paneer indien|Paneer Käse|paneer indiano|パニール|파니르|印度奶酪|بانير|queijo paneer|पनीर|keju paneer|พะเนียร์|phô mai paneer
condensed milk|leche condensada|lait concentré sucré|gezuckerte Kondensmilch|latte condensato|コンデンスミルク/練乳|연유|炼乳/炼奶|حليب مكثف|leite condensado|कंडेंस्ड मिल्क|susu kental manis|นมข้นหวาน|sữa đặc
egg|huevo/huevos|oeuf/oeufs/œuf|Ei/Eier|uovo/uova|卵/たまご/玉子|계란/달걀|鸡蛋/蛋|بيض/بيضة|ovo/ovos|अंडा/अंडे|telur|ไข่/ไข่ไก่|trứng/trứng gà
flour|harina de trigo/harina|farine/farine de blé|Mehl/Weizenmehl|farina|小麦粉/薄力粉|밀가루|面粉|دقيق/طحين|farinha de trigo|मैदा/आटा|tepung terigu|แป้งสาลี|bột mì
bread|pan/pan de molde|pain|Brot|pane|パン/食パン|빵/식빵|面包|خبز|pão|ब्रेड/रोटी|roti tawar|ขนมปัง|bánh mì
breadcrumbs|pan rallado|chapelure|Semmelbrösel/Paniermehl|pangrattato|パン粉|빵가루|面包糠|بقسماط|farinha de rosca|ब्रेडक्रंब|tepung roti|เกล็ดขนมปัง|bột chiên xù
pasta|pastas|pâtes|Nudeln|pasta secca|パスタ/マカロニ|파스타|意大利面|مكرونة/معكرونة|massa/macarrão|पास्ता|makaroni|พาสต้า|mì ý/nui
semolina|sémola|semoule|Grieß|semola|セモリナ粉|세몰리나|粗麦粉|سميد|semolina de trigo|सूजी/रवा|semolina gandum|แป้งเซโมลินา|bột semolina
soy sauce|salsa de soja/salsa de soya|sauce soja|Sojasauce/Sojasoße|salsa di soia|醤油/しょうゆ|간장/진간장|酱油/生抽/老抽|صلصة الصويا|molho de soja/shoyu|सोया सॉस|kecap asin|ซีอิ๊ว/ซีอิ๊วขาว|nước tương/xì dầu
tofu|tofu firme|tofu ferme|Tofu fest|tofu solido|豆腐|두부|豆腐干|توفو|queijo de soja|टोफू|tahu|เต้าหู้|đậu phụ/đậu hũ
miso|pasta de miso|pâte miso|Misopaste|pasta di miso|味噌/みそ|일본된장|味噌酱|ميسو|pasta de missô|मीसो|pasta miso|มิโสะ|tương miso
peanuts|cacahuete/cacahuetes/maní/cacahuate/cacahuates|cacahuète/cacahuètes/arachides|Erdnuss/Erdnüsse|arachidi|ピーナッツ/落花生|땅콩|花生/花生米|فول سوداني|amendoim|मूंगफली|kacang tanah|ถั่วลิสง|đậu phộng/lạc
peanut butter|mantequilla de cacahuete/mantequilla de maní|beurre de cacahuète|Erdnussbutter|burro di arachidi|ピーナッツバター|땅콩버터|花生酱|زبدة الفول السوداني|manteiga de amendoim/pasta de amendoim|पीनट बटर|selai kacang|เนยถั่ว|bơ đậu phộng
almonds|almendra/almendras|amande/amandes|Mandel/Mandeln|mandorle|アーモンド|아몬드|杏仁/巴旦木|لوز|amêndoa/amêndoas|बादाम|kacang almond|อัลมอนด์|hạnh nhân
cashews|anacardos/marañón|noix de cajou|Cashewkerne|anacardi|カシューナッツ|캐슈넛|腰果|كاجو|castanha de caju/caju|काजू|kacang mete|เม็ดมะม่วงหิมพานต์|hạt điều
walnuts|nuez/nueces|noix|Walnuss/Walnüsse|noci|くるみ/クルミ|호두|核桃|جوز/عين الجمل|nozes|अखरोट|kacang kenari|วอลนัท|quả óc chó
hazelnuts|avellana/avellanas|noisette/noisettes|Haselnuss/Haselnüsse|nocciole|ヘーゼルナッツ|헤이즐넛|榛子|بندق|avelã/avelãs|हेज़लनट|kacang hazel|เฮเซลนัท|hạt phỉ
pistachios|pistacho/pistachos|pistache/pistaches|Pistazien|pistacchi|ピスタチオ|피스타치오|开心果|فستق|pistácio/pistácios|पिस्ता|kacang pistachio|พิสตาชิโอ|hạt dẻ cười
sesame seeds|sésamo/ajonjolí|graines de sésame/sésame|Sesam|semi di sesamo/sesamo|ごま/胡麻|참깨|芝麻|سمسم|gergelim|तिल|wijen|งา|mè/hạt mè
sesame oil|aceite de sésamo|huile de sésame|Sesamöl|olio di sesamo|ごま油|참기름|香油/芝麻油|زيت السمسم|óleo de gergelim|तिल का तेल|minyak wijen|น้ำมันงา|dầu mè
tahini|pasta de sésamo|purée de sésame|Sesampaste|crema di sesamo|練りごま|타히니|芝麻酱|طحينة|pasta de gergelim|ताहिनी|pasta wijen|ทาฮินี|sốt mè tahini
fish|pescado|poisson|Fisch|pesce|魚|생선|鱼|سمك|peixe|मछली|ikan|ปลา|cá trắng
fish sauce|salsa de pescado|sauce de poisson/nuoc-mâm|Fischsauce|salsa di pesce|魚醤/ナンプラー|액젓/멸치액젓|鱼露|صلصة السمك|molho de peixe|फिश सॉस|kecap ikan|น้ำปลา|nước mắm
salmon|salmón|saumon|Lachs|salmone|鮭/サーモン|연어|三文鱼|سلمون|salmão|सैल्मन|ikan salmon|แซลมอน|cá hồi
tuna|atún|thon|Thunfisch|tonno|まぐろ/ツナ|참치|金枪鱼|تونة|atum|टूना|ikan tuna|ทูน่า|cá ngừ
cod|bacalao|cabillaud/morue|Kabeljau|merluzzo/baccalà|たら/鱈|대구|鳕鱼|سمك القد|bacalhau|कॉड मछली|ikan kod|ปลาค็อด|cá tuyết
dashi|caldo dashi|bouillon dashi|Dashi-Brühe|brodo dashi|だし/出汁|다시|日式高汤|داشي|caldo de peixe dashi|दाशी|kaldu dashi|ดาชิ|nước dùng dashi
shrimp|camarón/camarones/gambas/langostinos|crevette/crevettes|Garnelen|gamberi/gamberetti|えび/海老/エビ|새우|虾/虾仁|جمبري/روبيان|camarão/camarões|झींगा|udang|กุ้ง|tôm/tép
shrimp paste|pasta de camarón|pâte de crevettes|Garnelenpaste|pasta di gamberi|シュリンプペースト|새우젓|虾酱|معجون الروبيان|pasta de camarão|झींगा पेस्ट|terasi|กะปิ|mắm tôm/mắm ruốc
oyster sauce|salsa de ostras|sauce d'huître|Austernsauce|salsa di ostriche|オイスターソース|굴소스|蚝油|صلصة المحار|molho de ostra|ऑयस्टर सॉस|saus tiram|ซอสหอยนางรม/น้ำมันหอย|dầu hào
squid|calamar/calamares|calmar/calamars|Tintenfisch|calamari/seppia|いか/イカ|오징어|鱿鱼|حبار/كاليماري|lula|स्क्विड|cumi/cumi cumi|ปลาหมึก|mực
mussels|mejillones|moules|Miesmuscheln|cozze|ムール貝|홍합|青口|بلح البحر|mexilhões|मसल्स|kerang|หอยแมลงภู่|vẹm
clams|almejas|palourdes|Venusmuscheln|vongole|あさり|조개/바지락|蛤蜊|محار|amêijoas|क्लैम|kerang kepah|หอยลาย|nghêu
crab|cangrejo|crabe|Krabbe/Krebs|granchio|かに/カニ|게|螃蟹/蟹|سلطعون|caranguejo/siri|केकड़ा|kepiting|ปู|cua
chicken|pollo|poulet|Hähnchen/Huhn|pollo intero|鶏肉/鳥肉|닭고기/닭|鸡肉/鸡|دجاج|frango/galinha|चिकन/मुर्गा|ayam|ไก่/เนื้อไก่|gà/thịt gà
chicken breast|pechuga de pollo|blanc de poulet|Hähnchenbrust|petto di pollo|鶏むね肉|닭가슴살|鸡胸肉|صدر دجاج|peito de frango|चिकन ब्रेस्ट|dada ayam|อกไก่|ức gà
chicken thigh|muslo de pollo|cuisse de poulet|Hähnchenschenkel|coscia di pollo|鶏もも肉|닭다리살|鸡腿肉|فخذ دجاج|coxa de frango/sobrecoxa|चिकन थाई|paha ayam|สะโพกไก่|đùi gà
beef|carne de res/ternera/carne de vaca|boeuf/bœuf|Rindfleisch|manzo|牛肉|소고기/쇠고기|牛腩|لحم بقري|carne bovina/carne de vaca|बीफ़/गोमांस|daging sapi|เนื้อวัว|thịt bò
ground beef|carne molida/carne picada|boeuf haché/viande hachée|Rinderhackfleisch/Hackfleisch|carne macinata|牛ひき肉|다진 소고기|牛肉末|لحم مفروم|carne moída/carne picada bovina|कीमा|daging giling|เนื้อบด|thịt bò xay
pork|cerdo/carne de cerdo|porc|Schweinefleisch|maiale|豚肉|돼지고기|猪肉|لحم خنزير|carne de porco/porco|सूअर का मांस/पोर्क|daging babi/babi|หมู/เนื้อหมู|thịt heo/thịt lợn
bacon|tocino/beicon/panceta|lardons/bacon fumé|Speck|pancetta|ベーコン|베이컨|培根|لحم خنزير مقدد|toucinho/bacon defumado|बेकन|daging asap babi|เบคอน|thịt xông khói
ham|jamón|jambon|Schinken|prosciutto|ハム|햄|火腿|لحم خنزير مدخن|presunto|हैम|ham babi|แฮม|giăm bông
lamb|cordero|agneau|Lamm/Lammfleisch|agnello|ラム肉/羊肉|양고기|羊肉片|لحم ضأن/لحم خروف|cordeiro|मटन/मेमने का मांस|daging domba|เนื้อแกะ|thịt cừu
rice|arroz|riz|Reis|riso|米/お米|쌀|大米|أرز/رز|arroz branco|चावल|beras|ข้าวสาร/ข้าว|gạo
onion|cebolla|oignon|Zwiebel|cipolla|玉ねぎ/たまねぎ|양파|洋葱|بصل|cebola|प्याज/प्याज़|bawang bombay|หอมหัวใหญ่|hành tây
garlic|ajo|ail|Knoblauch|aglio|にんにく/ニンニク|마늘|大蒜/蒜|ثوم|alho|लहसुन|bawang putih|กระเทียม|tỏi
ginger|jengibre|gingembre|Ingwer|zenzero|生姜/しょうが|생강|姜/生姜|زنجبيل|gengibre|अदरक|jahe|ขิง|gừng
tomato|tomate/jitomate|tomate fraîche/tomates|Tomate/Tomaten|pomodoro/pomodori|トマト|토마토|番茄/西红柿|طماطم/بندورة|tomate maduro|टमाटर|tomat|มะเขือเทศ|cà chua
potato|patata/papa/papas/patatas|pomme de terre/pommes de terre|Kartoffel/Kartoffeln|patate|じゃがいも/ジャガイモ|감자|土豆/马铃薯|بطاطس/بطاطا|batata/batatas|आलू|kentang|มันฝรั่ง|khoai tây
carrot|zanahoria|carotte/carottes|Karotte/Möhre/Karotten|carota/carote|にんじん/人参|당근|胡萝卜|جزر|cenoura|गाजर|wortel|แครอท|cà rốt
cabbage|repollo/col|chou|Kohl/Weißkohl|cavolo|キャベツ|양배추|卷心菜/包菜|ملفوف/كرنب|repolho|पत्तागोभी|kol/kubis|กะหล่ำปลี|bắp cải
spinach|espinaca/espinacas|épinards|Spinat|spinaci|ほうれん草|시금치|菠菜|سبانخ|espinafre|पालक|bayam|ผักโขม|rau bina
eggplant|berenjena|aubergine française|Aubergine frisch|melanzana/melanzane|なす/茄子|가지|茄瓜|باذنجان|berinjela/beringela|बैंगन|terong|มะเขือยาว|cà tím
chili|chile/ají/guindilla|piment|Chilischote|peperoncino|唐辛子|고추|辣椒|فلفل حار|pimenta malagueta|हरी मिर्च/मिर्च|cabai|พริก|ớt
bell pepper|pimiento/pimentón rojo|poivron|Paprikaschote|peperone/peperoni verdura|ピーマン/パプリカ|피망|甜椒/彩椒|فلفل رومي|pimentão|शिमला मिर्च|paprika merah|พริกหวาน|ớt chuông
mushroom|champiñón/champiñones/setas|champignon/champignons|Pilze/Champignons|funghi|きのこ/しいたけ|버섯|蘑菇/香菇|فطر/مشروم|cogumelo/cogumelos|मशरूम|jamur|เห็ด|nấm
cooking oil|aceite|huile|Öl/Pflanzenöl|olio di semi|サラダ油/油|식용유|食用油|زيت نباتي/زيت|óleo|तेल|minyak goreng|น้ำมันพืช|dầu ăn
olive oil|aceite de oliva|huile d'olive|Olivenöl|olio d'oliva/olio extravergine|オリーブオイル|올리브유|橄榄油|زيت الزيتون|azeite|जैतून का तेल|minyak zaitun|น้ำมันมะกอก|dầu ô liu
salt|sal|sel|Salz|sale|塩|소금|盐|ملح|sal marinho|नमक|garam|เกลือ|muối
black pepper|pimienta negra/pimienta|poivre noir/poivre|schwarzer Pfeffer/Pfeffer|pepe nero/pepe|黒こしょう/こしょう|후추|黑胡椒|فلفل أسود|pimenta do reino/pimenta preta|काली मिर्च|lada hitam/merica|พริกไทยดำ|tiêu đen/tiêu
sugar|azúcar|sucre|Zucker|zucchero|砂糖|설탕|白糖/糖|سكر|açúcar|चीनी|gula pasir/gula|น้ำตาล|đường
vinegar|vinagre|vinaigre|Essig|aceto|酢/お酢|식초|醋|خل|vinagre branco|सिरका|cuka|น้ำส้มสายชู|giấm
lemon|limón amarillo|citron|Zitrone|limone|レモン|레몬|柠檬|ليمون|limão siciliano|नींबू|lemon kuning|เลมอน|chanh vàng
lime|lima/limón|citron vert|Limette|lime verde|ライム|라임|青柠|ليمون أخضر|limão|कागज़ी नींबू|jeruk nipis|มะนาว|chanh
coconut milk|leche de coco|lait de coco|Kokosmilch|latte di cocco|ココナッツミルク|코코넛 밀크|椰浆/椰奶|حليب جوز الهند|leite de coco|नारियल का दूध|santan|กะทิ|nước cốt dừa
water|agua|eau|Wasser|acqua|水|물|清水|ماء|água|पानी|air putih|น้ำเปล่า|nước lọc
chickpeas|garbanzo/garbanzos|pois chiches|Kichererbsen|ceci|ひよこ豆|병아리콩|鹰嘴豆|حمص|grão de bico|छोले/काबुली चना|kacang arab|ถั่วลูกไก่|đậu gà
red lentils|lentejas/lentejas rojas|lentilles/lentilles corail|Linsen/rote Linsen|lenticchie|レンズ豆|렌틸콩|红扁豆|عدس|lentilhas|मसूर दाल|kacang lentil|ถั่วเลนทิล|đậu lăng
kidney beans|frijoles/judías/alubias|haricots rouges|Kidneybohnen|fagioli|いんげん豆|강낭콩|红腰豆|فاصوليا|feijão|राजमा|kacang merah|ถั่วแดง|đậu đỏ tây
cilantro|cilantro fresco|coriandre|Koriander|coriandolo|パクチー|고수|香菜|كزبرة|coentro|हरा धनिया|daun ketumbar|ผักชี|rau mùi/ngò
wine|vino|vin|Wein|vino rosso|ワイン|와인|葡萄酒|نبيذ|vinho|वाइन|anggur masak|ไวน์|rượu vang`;

export const LOCAL_NAMES: [key: string, byLang: Record<string, string[]>][] = ROWS.trim().split("\n").map((row) => {
  const [key, ...cells] = row.split("|");
  return [key, Object.fromEntries(LANGS.map((l, i) => [l, cells[i].split("/")]))];
});

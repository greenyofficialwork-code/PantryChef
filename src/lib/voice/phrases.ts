import { plainDigits } from "../domain/translation";
import { type Command, parseCommand } from "./commands";

/**
 * Everyday cooking commands in languages other than English and Filipino (those are in commands.ts). Like them, this runs
 * on the device. It only acts on short, clear commands: questions and anything negated go to the AI, never to a timer.
 */
interface Pack {
  next: string; previous: string; repeat: string; start: string; pause: string; resume: string; left: string; off: string; finish: string;
  timer: string; add: string; less: string; minute: string; second: string; hour: string;
  /** Words that make it a question or a "don't". */
  block: string;
  /** 1 to 10, then 15, 20 and 30. */
  numbers: string;
  /** Written without spaces between words, or with endings attached. */
  joined?: boolean;
}
const PACKS: Record<string, Pack> = {
  es: { next: "siguiente|próximo|próxima|siguiente paso|continúa|adelante", previous: "anterior|atrás|vuelve atrás|paso anterior", repeat: "repite|repítelo|repetir|otra vez|léelo", start: "inicia|iniciar|empieza|comienza|arranca|pon|activa", pause: "pausa|para|detén|pausar", resume: "reanuda|continúa|sigue|reanudar", left: "cuánto falta|cuánto tiempo queda|cuánto queda|cuántos minutos faltan|cuántos minutos quedan", off: "apaga la alarma|para la alarma|quita la alarma", finish: "terminé de cocinar|he terminado de cocinar|terminar de cocinar", timer: "temporizador|cronómetro|timer|reloj", add: "añade|agrega|suma|más", less: "quita|resta|menos", minute: "minutos|minuto", second: "segundos|segundo", hour: "horas|hora", block: "no|nunca|si|por qué|puedo|debo|debería|qué pasa|cuándo", numbers: "un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta" },
  fr: { next: "suivant|suivante|étape suivante|prochaine étape|continue", previous: "précédent|précédente|étape précédente|retour|reviens en arrière", repeat: "répète|répéter|encore une fois|relis|redis", start: "démarre|démarrer|lance|commence|mets|active", pause: "pause|mets en pause|arrête|arrêter", resume: "reprends|reprendre|continue|relance", left: "combien de temps reste|combien de temps il reste|il reste combien|temps restant|combien de minutes", off: "éteins l'alarme|arrête l'alarme|coupe l'alarme", finish: "j'ai fini de cuisiner|cuisine terminée", timer: "minuteur|minuterie|chronomètre|timer", add: "ajoute|rajoute|plus", less: "enlève|retire|moins", minute: "minutes|minute", second: "secondes|seconde", hour: "heures|heure", block: "ne|n'|pas|jamais|si|pourquoi|puis je|est ce que|dois je|quand", numbers: "une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|vingt|trente" },
  de: { next: "weiter|nächster|nächster schritt|nächsten schritt|nächste", previous: "zurück|vorheriger|vorheriger schritt|einen schritt zurück", repeat: "wiederhole|wiederholen|noch einmal|nochmal|noch mal|vorlesen", start: "starte|starten|start|stelle|stell|beginne", pause: "pause|pausiere|stopp|stoppe|anhalten|halte", resume: "fortsetzen|weiterlaufen|setze fort|weiter", left: "wie lange noch|wie viel zeit|wie viele minuten noch|verbleibende zeit|restzeit", off: "alarm aus|wecker aus|alarm ausschalten|alarm stoppen", finish: "fertig gekocht|kochen beenden", timer: "timer|wecker|kurzzeitwecker|uhr", add: "mehr|plus|hinzufügen|verlängere|länger|dazu", less: "weniger|minus|verkürze|kürzer", minute: "minuten|minute", second: "sekunden|sekunde", hour: "stunden|stunde", block: "nicht|kein|keinen|nie|wenn|falls|warum|kann ich|darf ich|soll ich|wann", numbers: "eine|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|fünfzehn|zwanzig|dreißig" },
  it: { next: "avanti|prossimo|prossimo passo|passo successivo|successivo|continua", previous: "indietro|precedente|passo precedente|torna indietro", repeat: "ripeti|ripetere|ancora una volta|rileggi", start: "avvia|avviare|inizia|fai partire|imposta|metti", pause: "pausa|metti in pausa|ferma|fermare", resume: "riprendi|riprendere|continua", left: "quanto manca|quanto tempo manca|quanto tempo resta|quanti minuti mancano", off: "spegni l'allarme|ferma l'allarme|spegni la sveglia", finish: "ho finito di cucinare|cottura finita", timer: "timer|cronometro|contaminuti", add: "aggiungi|più|altri", less: "togli|meno|riduci", minute: "minuti|minuto", second: "secondi|secondo", hour: "ore|ora", block: "non|mai|se|perché|posso|devo|dovrei|quando", numbers: "un|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|quindici|venti|trenta" },
  pt: { next: "próximo|próxima|próximo passo|seguinte|avançar|continuar", previous: "anterior|voltar|volta|passo anterior", repeat: "repete|repetir|repita|de novo|outra vez|leia", start: "iniciar|inicia|inicie|começar|começa|comece|liga|ligar|coloca", pause: "pausa|pausar|pause|para|parar", resume: "retomar|retoma|continua|continuar|continue", left: "quanto falta|quanto tempo falta|quanto tempo resta|quantos minutos faltam", off: "desliga o alarme|desligar o alarme|para o alarme", finish: "terminei de cozinhar|acabei de cozinhar", timer: "temporizador|cronômetro|cronómetro|timer", add: "adiciona|adicionar|adicione|mais|acrescenta", less: "tira|tirar|menos|reduz", minute: "minutos|minuto", second: "segundos|segundo", hour: "horas|hora", block: "não|nunca|se|por que|porquê|posso|devo|deveria|quando", numbers: "um|dois|três|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta" },
  id: { next: "lanjut|berikutnya|selanjutnya|langkah berikutnya|langkah selanjutnya", previous: "sebelumnya|kembali|mundur|langkah sebelumnya", repeat: "ulangi|ulang|sekali lagi|bacakan", start: "mulai|nyalakan|jalankan|pasang|setel", pause: "jeda|hentikan|berhenti|pause|stop", resume: "lanjutkan", left: "berapa lama lagi|sisa waktu|berapa menit lagi|waktu tersisa", off: "matikan alarm|hentikan alarm", finish: "selesai memasak|sudah selesai masak", timer: "timer|pengatur waktu|penghitung waktu", add: "tambah|tambahkan|lagi", less: "kurangi|kurang", minute: "menit", second: "detik", hour: "jam", block: "jangan|tidak|nggak|kalau|jika|kenapa|mengapa|bolehkah|boleh|apakah|kapan|haruskah", numbers: "satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|lima belas|dua puluh|tiga puluh" },
  vi: { next: "tiếp theo|bước tiếp theo|tiếp|bước sau|kế tiếp", previous: "quay lại|bước trước|trước đó|trở lại", repeat: "lặp lại|nhắc lại|đọc lại|nói lại", start: "bắt đầu|bật|khởi động|đặt|hẹn", pause: "tạm dừng|dừng|ngừng", resume: "tiếp tục", left: "còn bao lâu|còn bao nhiêu phút|còn mấy phút|thời gian còn lại|còn bao nhiêu thời gian", off: "tắt chuông|tắt báo thức|tắt báo động", finish: "nấu xong rồi|đã nấu xong", timer: "hẹn giờ|bộ đếm|đồng hồ|timer|đếm giờ", add: "thêm|cộng", less: "bớt|giảm|trừ", minute: "phút", second: "giây", hour: "giờ|tiếng", block: "đừng|không|nếu|tại sao|vì sao|có nên|có thể|khi nào|được không", numbers: "một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười|mười lăm|hai mươi|ba mươi" },
  hi: { next: "अगला|अगला कदम|आगे|आगे बढ़ो|अगला स्टेप", previous: "पिछला|पीछे|वापस|पिछला कदम|पिछला स्टेप", repeat: "दोहराओ|दोहराएं|दोहराइए|फिर से|फिर से बोलो|दोबारा", start: "शुरू|चालू|शुरू करो|लगाओ|चलाओ", pause: "रोको|रोकें|रोकिए|पॉज़|पॉज", resume: "जारी|फिर शुरू|फिर से शुरू", left: "कितना समय|कितना टाइम|कितने मिनट बाकी|कितना समय बचा|कितनी देर", off: "अलार्म बंद|अलार्म बंद करो", finish: "खाना बन गया|पकाना खत्म", timer: "टाइमर|घड़ी", add: "जोड़ो|और|बढ़ाओ|जोड़ें", less: "घटाओ|कम|घटाएं", minute: "मिनट", second: "सेकंड|सेकेंड", hour: "घंटे|घंटा", block: "मत|नहीं|न|अगर|क्यों|क्या|कब|सकता|सकती|चाहिए", numbers: "एक|दो|तीन|चार|पांच|छह|सात|आठ|नौ|दस|पंद्रह|बीस|तीस" },
  ar: { next: "التالي|التالية|الخطوة التالية|بعدها", previous: "السابق|السابقة|ارجع|الخطوة السابقة|رجوع", repeat: "كرر|أعد|اعد|مرة أخرى|مرة ثانية|اقرأ", start: "ابدأ|ابدا|شغل|اضبط", pause: "أوقف|اوقف|توقف|إيقاف مؤقت", resume: "استأنف|أكمل|اكمل|واصل|تابع", left: "كم بقي|كم تبقى|كم دقيقة بقيت|الوقت المتبقي|كم الوقت المتبقي", off: "أطفئ المنبه|أوقف المنبه|اطفئ المنبه|أطفئ الإنذار", finish: "انتهيت من الطبخ|انتهى الطبخ", timer: "المؤقت|مؤقت|تايمر", add: "أضف|اضف|زد|زيادة", less: "أنقص|انقص|قلل", minute: "دقائق|دقيقة|دقيقه", second: "ثواني|ثانية|ثوان", hour: "ساعات|ساعة", block: "لا |لا تبدأ|لا توقف|إذا|اذا|لماذا|هل|متى|لو ", numbers: "واحدة|اثنتان|ثلاث|أربع|خمس|ست|سبع|ثماني|تسع|عشر|خمس عشرة|عشرين|ثلاثين", joined: true },
  ja: { next: "次へ|次の手順|次のステップ|次|進んで", previous: "前へ|前の手順|前のステップ|戻って|戻る|ひとつ前", repeat: "もう一度|もう一回|繰り返して|くり返して|読んで", start: "スタート|開始|始めて|セット|かけて", pause: "一時停止|止めて|ストップ|停止", resume: "再開|続けて", left: "あと何分|残り時間|残り何分|あとどのくらい|あとどれくらい", off: "アラームを止めて|アラーム止めて|アラームオフ|アラームを消して", finish: "料理完成|料理が終わった|調理終了", timer: "タイマー", add: "追加|延長|足して|増やして", less: "減らして|短く|引いて", minute: "分", second: "秒", hour: "時間", block: "ないで|しない|なぜ|どうして|もし|べき|てもいい|ていい|いつ|ですか|たら", numbers: "一|二|三|四|五|六|七|八|九|十|十五|二十|三十", joined: true },
  ko: { next: "다음|다음 단계|넘어가", previous: "이전|이전 단계|뒤로|돌아가", repeat: "다시 말해|다시 읽어|반복|한번 더|한 번 더", start: "시작|켜 줘|켜줘|맞춰|설정", pause: "일시정지|일시 정지|멈춰|정지|중지", resume: "다시 시작|재개|계속", left: "얼마나 남|몇 분 남|남은 시간|얼마 남", off: "알람 꺼|알람 끄|알람 멈춰", finish: "요리 끝|요리 완료|다 만들었", timer: "타이머", add: "추가|더|늘려", less: "빼|줄여", minute: "분", second: "초", hour: "시간", block: "하지 마|하지마|지 마|않|안 |만약|왜|되나|될까|해도|언제|어떻게|야 하", numbers: "일|이|삼|사|오|육|칠|팔|구|십|십오|이십|삼십", joined: true },
  zh: { next: "下一步|下一个|继续下一步|下一", previous: "上一步|返回|上一个|后退", repeat: "重复|再说一遍|再读一遍|再来一遍|重说", start: "开始|启动|开启|设置|设定|定", pause: "暂停|停止|停下|停一下", resume: "继续|恢复", left: "还剩多久|还剩多少时间|还有多久|剩余时间|还有几分钟|还剩几分钟", off: "关闭闹钟|关掉闹钟|停止闹铃|关闹钟|关掉闹铃", finish: "做好了|烹饪完成|煮好了", timer: "计时器|定时器|计时|定时", add: "加|增加|延长|再加|多", less: "减|减少|缩短", minute: "分钟|分鐘|分", second: "秒钟|秒", hour: "小时|个小时", block: "不|别|如果|为什么|吗|能不能|可以|应该|什么时候|怎么", numbers: "一|二|三|四|五|六|七|八|九|十|十五|二十|三十", joined: true },
  th: { next: "ถัดไป|ขั้นต่อไป|ขั้นตอนต่อไป|ต่อไป", previous: "ย้อนกลับ|ก่อนหน้า|ขั้นตอนก่อนหน้า|กลับไป", repeat: "พูดอีกครั้ง|อีกครั้ง|ทวน|อ่านใหม่|พูดซ้ำ", start: "เริ่ม|เปิด|ตั้ง", pause: "หยุด|หยุดชั่วคราว|พัก", resume: "ทำต่อ|จับเวลาต่อ|เล่นต่อ", left: "เหลืออีกกี่นาที|เหลือเวลา|เหลืออีกเท่าไ|อีกกี่นาที|เวลาที่เหลือ", off: "ปิดเสียงเตือน|ปิดนาฬิกาปลุก|หยุดเสียงเตือน", finish: "ทำอาหารเสร็จ|ทำเสร็จแล้ว", timer: "ตัวจับเวลา|จับเวลา|ไทเมอร์|นาฬิกา", add: "เพิ่ม|เพิ่มเวลา", less: "ลด|ลดเวลา", minute: "นาที", second: "วินาที", hour: "ชั่วโมง", block: "อย่า|ไม่|ถ้า|ทำไม|ได้ไหม|ควร|เมื่อไ|หรือเปล่า", numbers: "หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|สิบห้า|ยี่สิบ|สามสิบ", joined: true },
};
export const SPOKEN_LANGUAGES = Object.keys(PACKS);
const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 30];
/** Speech is normalised before matching, which splits some Thai and Hindi letters, so the phrases must be too. */
const words = (s: string) => s.normalize("NFKC").split("|");
const byLength = (s: string) => words(s).sort((a, b) => b.length - a.length);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const clean = (raw: string) => plainDigits(raw.normalize("NFKC").toLowerCase()).replace(/[’`]/g, "'").replace(/[^\p{L}\p{M}\p{N}' ]/gu, " ").replace(/\s+/g, " ").trim();

function seconds(text: string, p: Pack): number | null {
  const number = `(\\d+|${byLength(p.numbers).map(esc).join("|")})`;
  let total = 0;
  for (const [unit, size] of [[p.hour, 3600], [p.minute, 60], [p.second, 1]] as const) {
    // Not inside a longer word, so "sei" isn't found in another number.
    const m = text.match(new RegExp(`${p.joined ? "" : "(?<![\\p{L}\\p{M}])"}${number}\\s*(?:${byLength(unit).map(esc).join("|")})${p.joined ? "" : "(?![\\p{L}\\p{M}])"}`, "u"));
    if (m) total += (/^\d/.test(m[1]) ? Number(m[1]) : VALUES[words(p.numbers).indexOf(m[1])]) * size;
  }
  return total || null;
}
/** A length of time said in the user's language, in seconds. */
export const heardDuration = (raw: string, lang: string) => (PACKS[lang] ? seconds(clean(raw), PACKS[lang]) : null);

export function parseSpoken(raw: string, lang: string): Command {
  const p = PACKS[lang];
  if (!p) return parseCommand(raw);
  const text = clean(raw);
  const has = (list: string) => words(list).some((w) => (p.joined ? text.includes(w) : ` ${text.replace(/'/g, "' ").replace(/\s+/g, " ")} `.includes(` ${w.replace(/'/g, "' ").trim()} `)));
  const short = p.joined ? text.replace(/ /g, "").length <= 22 : text.split(" ").length <= 9;
  if (!short) return has(p.block) ? { type: "unknown" } : parseCommand(raw);
  // The one question answered on the device. It never changes anything.
  if (has(p.left)) return { type: "timer_status" };
  if (has(p.block)) return { type: "unknown" };
  if (has(p.off)) return { type: "timer_dismiss" };
  const time = seconds(text, p);
  if (time && has(p.less)) return { type: "timer_adjust", seconds: -time };
  if (time && has(p.add)) return { type: "timer_adjust", seconds: time };
  if (time && (has(p.timer) || has(p.start))) return { type: "timer_start", seconds: time };
  if (has(p.timer)) {
    if (has(p.resume)) return { type: "timer_resume" };
    if (has(p.pause)) return { type: "timer_pause" };
    if (has(p.start)) return { type: "timer_start" };
  }
  const brief = p.joined ? text.replace(/ /g, "").length <= 14 : text.split(" ").length <= 5;
  if (brief && !time) {
    if (has(p.finish)) return { type: "finish" };
    if (has(p.repeat) && !has(p.start)) return { type: "repeat" };
    if (has(p.previous)) return { type: "previous" };
    if (has(p.next)) return { type: "next" };
    if (has(p.pause)) return { type: "timer_pause" };
    if (has(p.resume)) return { type: "timer_resume" };
  }
  return parseCommand(raw);
}

/** What the tutorial teaches, in the user's own language. */
export const spokenExamples = (lang: string): string[] | null => {
  const p = PACKS[lang];
  if (!p) return null;
  const first = (s: string) => s.split("|")[0];
  const gap = p.joined && lang !== "ko" && lang !== "ar" ? "" : " ";
  const order = ["ja", "ko", "hi"].includes(lang) ? [first(p.timer), first(p.start)] : [first(p.start), first(p.timer)];
  return [first(p.next), order.join(gap), first(p.left), first(p.repeat)];
};

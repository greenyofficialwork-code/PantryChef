import { parseDuration } from "../domain/duration";

/**
 * Turns speech in English, Filipino or Taglish into a structured command. This runs on the device, so
 * everyday commands are instant and work without the AI. Anything it isn't sure about comes back as
 * "unknown" and goes to the AI, which must answer with one of these same commands.
 */
export type Command =
  | { type: "next" }
  | { type: "previous" }
  | { type: "repeat" }
  | { type: "goto"; step: number }
  | { type: "timer_start"; name?: string; seconds?: number }
  | { type: "timer_pause"; name?: string }
  | { type: "timer_resume"; name?: string }
  | { type: "timer_reset"; name?: string }
  | { type: "timer_adjust"; seconds: number; name?: string }
  | { type: "timer_status"; name?: string }
  | { type: "timer_dismiss" }
  | { type: "ingredient_amount"; name: string }
  | { type: "temperature" }
  | { type: "servings" }
  | { type: "what_next" }
  | { type: "pantry_list" }
  | { type: "have_enough" }
  | { type: "cook_with"; name: string }
  | { type: "speech_pause" }
  | { type: "speech_resume" }
  | { type: "finish" }
  | { type: "unknown" };

const NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90,
  isa: 1, isang: 1, dalawa: 2, dalawang: 2, tatlo: 3, tatlong: 3, apat: 4, lima: 5, limang: 5, anim: 6, pito: 7, pitong: 7, walo: 8, walong: 8, siyam: 9, sampu: 10, sampung: 10,
  labinlima: 15, labinlimang: 15, dalawampu: 20, dalawampung: 20, tatlumpu: 30, tatlumpung: 30,
  uno: 1, dos: 2, tres: 3, kwatro: 4, singko: 5, sais: 6, siete: 7, otso: 8, nuwebe: 9, diyes: 10, kinse: 15, bente: 20, beinte: 20, trenta: 30, treinta: 30, kwarenta: 40, singkwenta: 50,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
};
const TENS = new Set([20, 30, 40, 50]);

function wordsToNumbers(text: string) {
  const out: string[] = [];
  let lastTens = false;
  const words = text.split(" ");
  words.forEach((w, i) => {
    // "seconds" is a unit; "second" only counts as an ordinal in "second step".
    const n = w === "second" && words[i + 1] !== "step" ? undefined : NUMBERS[w];
    if (n === undefined) {
      out.push(w);
      lastTens = false;
    } else if (lastTens && n < 10) {
      out.push(String(Number(out.pop()) + n));
      lastTens = false;
    } else {
      out.push(String(n));
      lastTens = TENS.has(n);
    }
  });
  return out.join(" ");
}

export function normalizeSpeech(raw: string) {
  const text = raw
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^\p{L}\p{N}'.\s-]/gu, " ")
    .replace(/\.(?!\d)/g, " ")
    .replace(/(\p{L}|\d)-(?=\p{L}|\d)/gu, "$1 ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(hey |hi |ok |okay |uy )?(pantry ?chef|pantry shef|chef)\s*/, "")
    .replace(/\b(please|pls|paki|nga|po|naman)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return wordsToNumbers(text).replace(/\bhalf (an? )?hour\b|\bkalahating oras\b/, "30 minutes").replace(/\b(an|a) (hour|minute)\b/, "1 $2")
    .replace(/(\d+) (?:more|pang|extra|additional) (minutes?|mins?|minuto|seconds?|hours?|oras)\b/, "$1 $2 more");
}

const FILIPINO =
  /\b(na|mo|yung|ang|ng|mga|ilang|ilan|gaano|ulitin|ulit|muna|pa|ba|susunod|sunod|balik|simulan|itigil|ituloy|dagdagan|bawasan|ano|anong|paano|pwede|puwede|meron|may|kaya|magkano|sa|ko|akin|lutuin|natitira|tapos|huwag|wag|natira|basahin|hinto|po|ito|niluluto)\b/;
export const soundsFilipino = (raw: string) => FILIPINO.test(raw.toLowerCase().replace(/[^a-z\s]/g, " "));

/** Words that carry no information about *which* timer is meant. */
const TIMER_NOISE = new Set(
  ("the a an my timer timers start begin set run pause stop resume continue unpause reset restart add more minus plus remove reduce subtract extend " +
    "minute minutes min mins second seconds sec secs hour hours for on in to of left remaining time how much many is there what what's whats now again " +
    "can you could would will i we want need let's lets go put give me it that this one and off turn out hold by from have has does yet cooking clock " +
    "na mo yung ang ng mga sa muna pa ba ko i ilang ilan gaano katagal kabagal natitira natitirang oras minuto segundo simulan umpisahan itigil ihinto hinto tigil " +
    "ituloy tuloy dagdagan bawasan magdagdag bawas dagdag ulit ulitin i-start istart i-pause natira para yan iyan iyon yun nung nang at po ka tayo mag magset lang nalang " +
    "still current step matapos bago matagal").split(" "),
);

function timerName(text: string): string | undefined {
  const words = text.split(" ").filter((w) => w && !TIMER_NOISE.has(w) && !/^\d/.test(w));
  return words.length && words.length <= 4 ? words.join(" ") : undefined;
}

const QUESTION = /^(what if|what happens|why|should i|can i|could i|may i|is it ok|do i need|paano kung|bakit|pwede ba|puwede ba|pwede bang|kailangan ba|dapat ba|when should|how do i|how can i|paano)\b/;
const NEGATED = /\b(don't|dont|do not|never|huwag|wag|hindi)\b/;

export function parseCommand(raw: string): Command {
  const t = normalizeSpeech(raw);
  if (!t) return { type: "unknown" };
  const has = (re: RegExp) => re.test(t);

  // ── Questions with an answer in the recipe or pantry ──────────────────────
  if (has(/\b(what (do|should|will) (i|we) do (next|after)|what('s| is| comes) (next|after)|after this step|ano(ng)? (ang )?(susunod|sunod|kasunod)|pagkatapos nito)\b/))
    return { type: "what_next" };
  if (has(/\b((do|have) (i|we) (have|got) (enough|everything|all)|enough ingredients|complete (na )?(ba )?(yung |ang )?(mga )?(ingredients|sangkap)|(kumpleto|sapat|kasya) (na )?ba)\b/))
    return { type: "have_enough" };
  let m = t.match(/\b(?:what (?:can|could) (?:i|we) (?:cook|make)|what to cook|ano(?:ng)? (?:ang )?(?:pwede|puwede|pwedeng|puwedeng|kaya)(?:ng)? (?:kong |ko |nating |natin )?(?:lutuin|iluto|gawin)) (?:with|using|from|sa|gamit(?: ang)?|out of)\s+(?:my |the |ang |yung |mga )*(.+)$/);
  if (m) return { type: "cook_with", name: m[1] };
  if (has(/\b(what('s| is)? (ingredients )?.*\b(in my pantry|left in|do i (still )?have)|what ingredients|anong? (mga )?(ingredients|sangkap|laman)|ano(ng)? (pa )?(ang |yung )?(meron|natitira)|ano pa(ng)? (ang )?(meron|ingredients|sangkap))\b/) && !has(/\b(timer|time|oras|minuto|minutes)\b/))
    return { type: "pantry_list" };
  if (has(/\b(temperature|temp|degrees|gaano kainit|how hot|init ng)\b/) && !has(/\binternal\b/)) return { type: "temperature" };
  if (has(/\b(how many (servings|people|persons|portions)|(ilang|ilan) (ang |yung )?(servings?|tao|serving)|good for how many|pang ?ilan)\b/)) return { type: "servings" };
  if (!has(/\b(minuto|minutes?|mins?|time|timer|oras|hours?|seconds?|long|katagal|steps?)\b/)) {
    m = t.match(/\b(?:how (?:much|many)|gaano karami(?:ng)?|ilang?|magkano(?:ng)?)\s+(?:(?:cups?|tablespoons?|teaspoons?|grams?|pieces?|cloves?) (?:of|ng) )?(?:ang |yung |the |na )*(.+?)(?:\s+(?:do|should|does|is|are|ang|yung|ba|kailangan|kelangan|ilalagay|need|needed|needs)\b.*)?$/);
    if (m && m[1]) return { type: "ingredient_amount", name: m[1] };
  }

  const duration = parseDuration(t) ?? undefined;
  const mentionsTimer = has(/\b(timer|timers|alarm|orasan)\b/);

  if (has(/\b(how (much|many|long)|ilang?|gaano)\b/) && has(/\b(left|remaining|pa|natitira(ng)?|more|to go|still)\b/) && has(/\b(time|minutes?|mins?|minuto|seconds?|oras|timer|long|katagal|hours?)\b/))
    return { type: "timer_status", name: timerName(t) };
  if (has(/\b(time left|time remaining|timer status|check (the )?.*timer|anong oras matatapos|matagal pa ba)\b/)) return { type: "timer_status", name: timerName(t) };

  // Anything else phrased as a question, or negated, is for the AI. Never act on it.
  if (has(QUESTION) || has(NEGATED)) return { type: "unknown" };

  // ── Timers ────────────────────────────────────────────────────────────────
  if (has(/\b(dismiss|silence|turn off the (alarm|timer)|stop the (alarm|beeping|ringing)|patayin|stop alarm)\b/)) return { type: "timer_dismiss" };
  if (duration && has(/\b(add|extend|plus|more|dagdag(an)?|magdagdag|pa)\b/) && !has(/\b(start|set|simulan)\b/)) return { type: "timer_adjust", seconds: duration, name: timerName(t) };
  if (duration && has(/\b(reduce|remove|subtract|minus|less|shorten|bawas(an)?|take off|take away)\b/)) return { type: "timer_adjust", seconds: -duration, name: timerName(t) };
  if (mentionsTimer || duration) {
    const name = timerName(t);
    if (has(/\b(resume|continue|unpause|ituloy|tuloy|itutuloy)\b/)) return { type: "timer_resume", name };
    if (has(/\b(reset|i reset)\b/)) return { type: "timer_reset", name };
    if (has(/\b(pause|stop|hold|itigil|ihinto|hinto|tigil)\b/)) return { type: "timer_pause", name };
    if (has(/\b(start|begin|set|run|simulan|umpisahan|istart|restart|go|on|timer for|mag timer|orasan)\b/) || (duration && mentionsTimer)) return { type: "timer_start", name, seconds: duration };
    if (mentionsTimer && t.split(" ").length <= 3) return { type: "timer_status", name };
    return { type: "unknown" };
  }

  // ── Navigation and reading ────────────────────────────────────────────────
  m = t.match(/\b(?:(?:go|jump|skip|move|take me|punta|pumunta|balik|bumalik|back)(?: ka| tayo)?(?: back)? (?:to|sa) )?(?:step|hakbang|number)(?: number)? (\d+)\b/) ?? t.match(/\b(\d+) step$/);
  if (m) return { type: "goto", step: Number(m[1]) };
  const short = t.split(" ").length <= 7;
  if (short && has(/\b(previous|go back|step back|last step|back|bumalik|balik|nakaraan(g)?|kanina)\b/)) return { type: "previous" };
  if (has(/\b(repeat|say (that|it) again|again|ulitin|ulit|paulit|pakiulit|read|basahin|pakibasa|come again)\b/)) return { type: "repeat" };
  if (short && has(/\b(stop (talking|speaking|reading)|be quiet|quiet|shush|tahimik|pause (speaking|reading|talking)|tumahimik)\b/)) return { type: "speech_pause" };
  if (short && has(/\b((continue|resume|keep) (speaking|reading|talking))\b/)) return { type: "speech_resume" };
  if (short && has(/\b(next|susunod|sunod|proceed|move on|continue|tuloy|done with this step|tapos na (ako )?(dito|to|ito))\b/)) return { type: "next" };
  if (short && has(/\b(finish cooking|i'm done cooking|im done cooking|finished cooking|tapos na (ako(ng)? )?(magluto|luto))\b/)) return { type: "finish" };
  if (/^(pause|resume|hinto|tigil|stop)( muna)?$/.test(t)) return { type: has(/resume/) ? "timer_resume" : "timer_pause" };
  if (/^(start|simulan|go)( mo)?( na)?$/.test(t)) return { type: "timer_start" };
  return { type: "unknown" };
}

/** The phrases the tutorial teaches. A test checks that each pair is understood, and means the same thing. */
export const EXAMPLES: { en: string; fil: string; type: Command["type"] }[] = [
  { en: "Next step", fil: "Susunod na", type: "next" },
  { en: "Start the timer", fil: "Start mo na yung timer", type: "timer_start" },
  { en: "How much time is left?", fil: "Ilang minutes pa?", type: "timer_status" },
  { en: "Repeat that", fil: "Ulitin mo", type: "repeat" },
];

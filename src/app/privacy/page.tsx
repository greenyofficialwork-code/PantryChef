import Link from "next/link";
import { Logo } from "@/components/app-nav";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Privacy" };
/** Plain facts about what the app does. Whoever runs it must add their own legal details; see the README. */
const PARTS: [string, string[]][] = [
  ["What PantryChef keeps", ["Your account email and name, and what you enter: pantry, allergies, diet, country, language, recipes, shopping list, cooking history, questions to the assistant and photos you add.", "Only you can read these. The one exception is a recipe you choose to submit: reviewers can read it with its photo, and if it's approved it is published with the name you gave."]],
  ["What goes to the AI", ["When you ask for recipes, scan a photo, use the assistant or have a recipe translated, the request goes to OpenAI with what it needs: your question, unexpired pantry items, allergies, diet, tastes, equipment, and country and region if you set them. Your name and email aren't included. We ask OpenAI not to store the exchange.", "Pantry photos are read once and not kept."]],
  ["Your voice", ["The microphone is off until you tap it, and we don't keep recordings. Your browser may send speech to its maker to turn it into text. Where a browser can't do that, a short recording goes to OpenAI and is then discarded."]],
  ["Counting", ["We count how many times each library recipe is opened per day, without recording who opened it. There is no advertising and no tracking by other companies."]],
  ["Your choices", ["You can download everything from your profile, or delete your account there. Deleting removes your data and photos. Recipes you had published stay in the library without your name."]],
];
export default async function Page() {
  const t = await getT();
  return (
    <main className="mx-auto max-w-2xl px-5 py-10"><Link href="/"><Logo /></Link><h1 className="mt-10 text-4xl">{t("Privacy")}</h1>
      {PARTS.map(([h, list]) => <section key={h} className="mt-8"><h2 className="text-2xl">{t(h)}</h2>{list.map((p) => <p key={p} className="mt-2 text-lg">{t(p)}</p>)}</section>)}
    </main>
  );
}

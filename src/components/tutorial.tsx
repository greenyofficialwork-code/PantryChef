"use client";
import { useLang, useT } from "@/components/i18n";
import { ArrowLeft, ArrowRight, Camera, Check, Keyboard, Mic, Pause, ShoppingBasket } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { finishTutorial } from "@/app/actions/profile";
import { EXAMPLES } from "@/lib/voice/commands";
import { spokenExamples } from "@/lib/voice/phrases";
import { Button, cx, Sheet } from "./ui";

/** Small pictures of the real screens, so people recognise them when they get there. */
const Row = ({ name, note, tone }: { name: string; note: string; tone: string }) => <div className="flex justify-between gap-3 rounded-xl bg-card px-4 py-2.5 shadow-card"><strong className="font-semibold">{name}</strong><span className={tone}>{note}</span></div>;
const STEPS = [
  {
    title: "Fill your pantry",
    text: "Add what's in your kitchen, or take a photo and confirm what PantryChef sees. Add dates and it warns you before food goes off.",
    picture: <div className="w-full max-w-64 space-y-2"><Row name="Chicken" note="Use by tomorrow" tone="text-honey-ink" /><Row name="Eggs" note="8 pcs" tone="text-soft" /><span className="flex items-center justify-center gap-2 rounded-full bg-leaf px-4 py-2.5 font-semibold text-white"><Camera size={18} />Scan a photo</span></div>,
  },
  {
    title: "Ask what you can cook",
    text: "“What Can I Cook Today?” suggests dishes from what you have. The percentage shows how much of the recipe is already in your pantry.",
    picture: <div className="w-full max-w-64 rounded-2xl bg-card p-5 shadow-card"><span className="rounded-full bg-sage px-3 py-1 text-sm font-semibold text-leaf-deep">100%</span><p className="mt-3 font-display text-xl">Tomato and Egg Stir-Fry</p><p className="text-soft">You have everything.</p></div>,
  },
  {
    title: "Cook hands-free",
    text: "Open a recipe and tap Start cooking. Move through the steps by voice in your language. Timers only start when you say so.",
    picture: <div className="w-full max-w-64 space-y-3"><p className="rounded-2xl rounded-br-sm bg-leaf px-4 py-2.5 text-white">“Start mo na yung timer”</p><div className="flex items-center justify-between rounded-2xl bg-card px-4 py-2.5 shadow-card"><span className="font-display text-3xl">24:59</span><span className="grid size-10 place-items-center rounded-full bg-leaf text-white"><Pause size={18} /></span></div></div>,
  },
  {
    title: "Shop for what's missing",
    text: "Send missing ingredients to your shopping list, then move them to your pantry once bought. You can change allergies in Profile at any time. Always check labels too.",
    picture: <div className="w-full max-w-64 space-y-2">{["Vinegar", "Bay leaf"].map((n, i) => <div key={n} className="flex items-center gap-3 rounded-xl bg-card px-4 py-2.5 shadow-card"><span className={cx("grid size-6 place-items-center rounded-md", i ? "border border-soft" : "bg-leaf text-white")}>{!i && <Check size={16} />}</span><span className={i ? "" : "text-soft line-through"}>{n}</span><ShoppingBasket size={17} className="ms-auto text-soft" /></div>)}</div>,
  },
];

export function WelcomeTour({ stocked, onClose }: { stocked: boolean; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const [at, setAt] = useState(0);
  const step = STEPS[at];
  const last = at === STEPS.length - 1;
  return (
    <Sheet title={t(step.title)} onClose={onClose}>
      <div key={at} className="rise">
        <div aria-hidden className="grid min-h-52 place-items-center rounded-2xl bg-sand/70 p-5">{step.picture}</div>
        <p className="mt-5 min-h-24 text-lg" aria-live="polite">{t(step.text)}</p>
      </div>
      <p className="mt-2 text-sm text-soft">{t("Step {n} of {n2}", { n: at + 1, n2: STEPS.length })}</p>
      <div className="mt-2 flex gap-1.5" aria-hidden>{STEPS.map((s, i) => <span key={s.title} className={cx("h-1.5 flex-1 rounded-full", i <= at ? "bg-leaf" : "bg-sand")} />)}</div>
      <div className="mt-5 flex items-center justify-between gap-3">
        {at ? <Button variant="ghost" onClick={() => setAt(at - 1)}><ArrowLeft size={18} className="rtl:rotate-180" />{t("Back")}</Button> : <Button variant="ghost" onClick={onClose}>{t("Skip tour")}</Button>}
        {last
          ? <Button onClick={() => { onClose(); if (!stocked) router.push("/pantry"); }}>{stocked ? t("Done") : t("Fill my pantry")}</Button>
          : <Button onClick={() => setAt(at + 1)}>{t("Next")}<ArrowRight size={18} className="rtl:rotate-180" /></Button>}
      </div>
    </Sheet>
  );
}

export const VoiceTips = ({ onClose }: { onClose: () => void }) => {
  const t = useT();
  const mine = spokenExamples(useLang());
  return (
  <Sheet title={t("Cook without touching your screen")} onClose={onClose}>
    <p className="flex items-center gap-4 text-lg"><span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-leaf text-white"><Mic size={22} /></span>{t("Tap the microphone once, then just talk. It turns red while it's listening.")}</p>
    <ul className="mt-5 divide-y divide-line rounded-2xl bg-sand/50 px-4">{EXAMPLES.map(({ en, fil }, i) => <li key={en} className="flex flex-wrap justify-between gap-x-4 py-2.5"><strong className="font-semibold">“{mine ? mine[i] : en}”</strong><span className="text-soft">“{mine ? en : fil}”</span></li>)}</ul>
    <p className="mt-5 flex items-center gap-3 text-soft"><Keyboard size={20} className="shrink-0" />{t("Noisy kitchen, or no microphone? Tap the keyboard and type instead.")}</p>
    <Button size="lg" className="mt-6 w-full" onClick={onClose}>{t("Got it")}</Button>
  </Sheet>
);
};

/** The tour, opened by itself the first time someone reaches Home. */
export function FirstVisitTour({ stocked }: { stocked: boolean }) {
  const [open, setOpen] = useState(true);
  // If this can't be saved, the worst case is seeing the tour again.
  return open && <WelcomeTour stocked={stocked} onClose={() => { setOpen(false); void finishTutorial("welcome").catch(() => {}); }} />;
}

export function TutorialReplay() {
  const t = useT();
  const [open, setOpen] = useState<"tour" | "voice" | null>(null);
  return (
    <section className="card p-6"><h2 className="mb-3 text-2xl">{t("Tutorials")}</h2>
      <div className="flex flex-wrap gap-3"><Button variant="secondary" onClick={() => setOpen("tour")}>{t("Quick tour")}</Button><Button variant="secondary" onClick={() => setOpen("voice")}>{t("Voice commands")}</Button></div>
      {open === "tour" && <WelcomeTour stocked onClose={() => setOpen(null)} />}
      {open === "voice" && <VoiceTips onClose={() => setOpen(null)} />}
    </section>
  );
}

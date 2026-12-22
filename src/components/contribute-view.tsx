"use client";
import { useRef, useState, useTransition } from "react";
import { submitRecipe, withdrawSubmission } from "@/app/actions/library";
import type { Submission } from "@/app/actions/admin";
import { uploadPhoto } from "@/lib/upload";
import { useT } from "./i18n";
import { EMPTY_FORM, RecipeFields } from "./recipe-fields";
import { useToast } from "./toast";
import { Button, Field, PageHeader } from "./ui";

const STATUS = { pending: "Waiting for review", approved: "Published", rejected: "Not published" };
export function ContributeView({ countries, cuisines, mine, name, userId, country }: { countries: { code: string; name: string }[]; cuisines: { name: string; country_code: string | null }[]; mine: Pick<Submission, "id" | "title" | "status" | "reviewer_note">[]; name: string; userId: string; country: string | null }) {
  const t = useT();
  const toast = useToast();
  const start0 = { ...EMPTY_FORM, country_code: country, cuisine: cuisines.find((c) => country && c.country_code === country)?.name ?? "" };
  const [form, setForm] = useState(start0);
  const [more, setMore] = useState({ country_region: "", culture: "", source_note: "", credit_name: name });
  const [agreed, setAgreed] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const uploaded = useRef<{ file: File; path: string } | null>(null);
  const [busy, start] = useTransition();
  const send = () => start(async () => {
    try {
      // Kept between tries, so fixing a mistake doesn't upload the photo twice.
      if (photo && uploaded.current?.file !== photo) uploaded.current = { file: photo, path: await uploadPhoto(photo, userId, "submission") };
      const r = await submitRecipe({ form, extra: { ...more, photo_path: photo ? uploaded.current!.path : null, agreed: agreed as true } });
      if (!r.ok) return toast(r.error, "error");
      toast(t("Thank you! A person will check it before it's published."));
      setForm(start0); setPhoto(null); setAgreed(false); setMore({ country_region: "", culture: "", source_note: "", credit_name: name });
      window.scrollTo({ top: 0 });
    } catch (e) {
      toast(e instanceof Error ? e.message : t("Something went wrong."), "error");
    }
  });
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={t("Share a recipe")} />
      <p className="-mt-4 text-lg text-soft">{t("A person checks every recipe before anyone else sees it. Published recipes carry your name.")}</p>
      {mine.length > 0 && <section className="card p-5"><h2 className="text-xl">{t("Your recipes")}</h2><ul className="mt-2 divide-y divide-line">{mine.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5"><span><strong className="font-semibold">{s.title}</strong>{s.reviewer_note && <span className="block text-[15px] text-soft">{s.reviewer_note}</span>}</span><span className="flex items-center gap-2 text-[15px] text-soft">{t(STATUS[s.status])}{s.status !== "approved" && <Button size="sm" variant="ghost" disabled={busy} onClick={() => start(async () => { const r = await withdrawSubmission(s.id); if (!r.ok) toast(r.error, "error"); })}>{s.status === "pending" ? t("Withdraw") : t("Remove")}</Button>}</span></li>)}</ul></section>}
      <form className="card space-y-5 p-5 sm:p-7" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <p className="rounded-xl bg-honey px-4 py-3 text-honey-ink">{t("Please write in English or Filipino, whichever you prefer. Our allergy checks read those two. Everyone can then read it in their own language.")}</p>
        <RecipeFields value={form} onChange={setForm} countries={countries} cuisines={cuisines} />
        <Field label={t("Region or town it comes from (optional)")}><input className="field" maxLength={80} value={more.country_region} onChange={(e) => setMore({ ...more, country_region: e.target.value })} /></Field>
        <Field label={t("The story behind it (optional)")}><textarea className="field" rows={3} maxLength={2000} value={more.culture} onChange={(e) => setMore({ ...more, culture: e.target.value })} placeholder={t("When is it eaten? Who taught you?")} /></Field>
        <Field label={t("How do you know this recipe?")} hint={t("Shown with the recipe. For example: my grandmother's recipe from Iloilo.")}><input className="field" required maxLength={500} value={more.source_note} onChange={(e) => setMore({ ...more, source_note: e.target.value })} /></Field>
        <Field label={t("Name to credit")}><input className="field" required maxLength={80} value={more.credit_name} onChange={(e) => setMore({ ...more, credit_name: e.target.value })} /></Field>
        <Field label={t("Photo you took (optional)")}><input type="file" accept="image/*" className="block w-full text-[15px]" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></Field>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-leaf" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>{t("I wrote this in my own words, not copied from a book or website, and PantryChef may publish it with my name.")}</span></label>
        <Button type="submit" size="lg" className="w-full" busy={busy} disabled={!agreed}>{t("Send for review")}</Button>
      </form>
    </div>
  );
}

"use client";
import { useLang, useT } from "@/components/i18n";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, LogOut, User, X } from "lucide-react";
import { useState, useTransition } from "react";
import { logOut } from "@/app/actions/auth";
import { deleteAccount, saveProfile, setAvatar } from "@/app/actions/profile";
import type { Profile } from "@/lib/data/types";
import { ALLERGENS } from "@/lib/domain/catalog";
import { EQUIPMENT, type Equipment } from "@/lib/domain/equipment";
import { SYSTEMS, type MeasureSystem } from "@/lib/domain/measure";
import { LANGUAGES } from "@/lib/i18n/languages";
import { DIETS } from "@/lib/domain/safety";
import { uploadPhoto } from "@/lib/upload";
import { AlertPermission } from "./timer-card";
import { Photo } from "./photo";
import { useToast } from "./toast";
import { Button, buttonClass, Chip, Field, PageHeader, Sheet, Spinner } from "./ui";
import { TutorialReplay } from "./tutorial";
import { VoiceSettings } from "./voice-settings";

export function ProfileView({ profile, email, avatarUrl, welcome, countries, cuisines }: { countries: { code: string; name: string }[]; cuisines: string[]; profile: Profile; email: string; avatarUrl: string | null; welcome: boolean }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [p, setP] = useState(profile);
  const [custom, setCustom] = useState("");
  const [saving, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState("");
  const flip = (k: "dietary" | "allergies" | "cuisines" | "equipment", v: string) => setP((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  const lang = useLang();
  const [allCuisines, setAllCuisines] = useState(false);
  const others = p.allergies.filter((a) => !(a in ALLERGENS));
  const dirty = JSON.stringify(p) !== JSON.stringify(profile);
  const addCustom = () => { const v = custom.trim().toLowerCase(); if (v && !p.allergies.includes(v)) flip("allergies", v); setCustom(""); };

  const photo = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const r = await setAvatar(await uploadPhoto(file, profile.id, "avatar"));
      if (!r.ok) throw new Error(r.error);
    } catch (e) {
      toast(e instanceof Error ? e.message : t("The photo didn't upload."), "error");
    }
    setUploading(false);
  };
  const save = () => start(async () => {
    if (welcome && !dirty) return router.push("/");
    const r = await saveProfile({ display_name: p.display_name, language: p.language, skill_level: p.skill_level, dietary: p.dietary, allergies: p.allergies, cuisines: p.cuisines, country: p.country, region: p.region, units: p.units, equipment: p.equipment as Equipment[] });
    if (r.ok && p.language !== lang) router.refresh();
    toast(r.ok ? t("Profile saved.") : r.error, r.ok ? "ok" : "error");
    if (r.ok && welcome) router.push("/");
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={welcome ? t("Welcome to PantryChef") : t("Profile")} />
      {welcome && <p className="-mt-3 mb-6 text-lg text-soft">{t("Tell me about allergies and tastes first, so every recipe is safe and worth making.")}</p>}
      <div className="space-y-5">
        <section className="card flex items-center gap-5 p-6">
          <label className="group relative cursor-pointer rounded-full focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-leaf">
            {avatarUrl ? <Photo src={avatarUrl} alt={t("Your profile picture")} className="size-20 rounded-full object-cover" /> : <span className="grid size-20 place-items-center rounded-full bg-sage text-leaf-deep"><User size={32} /></span>}
            <span className="absolute -bottom-1 -end-1 grid size-9 place-items-center rounded-full bg-leaf text-white">{uploading ? <Spinner /> : <Camera size={17} />}</span>
            <span className="sr-only">{t("Change profile picture")}</span><input type="file" accept="image/*" className="sr-only" disabled={uploading} onChange={(e) => void photo(e.target.files?.[0])} />
          </label>
          <div className="min-w-0 flex-1"><Field label={t("Name")}><input className="field" value={p.display_name} maxLength={80} onChange={(e) => setP({ ...p, display_name: e.target.value })} /></Field><p className="mt-1.5 truncate text-sm text-soft">{email}</p></div>
        </section>
        <section className="card p-6">
          <h2 className="mb-3 text-2xl">{t("Where you cook")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Language")} hint={t("For the app, new recipes and voice control.")}><select className="field" value={p.language} onChange={(e) => setP({ ...p, language: e.target.value })}>{LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}</select></Field>
            <Field label={t("Measurements")} hint={t("The original amount always stays visible.")}><select className="field" value={p.units} onChange={(e) => setP({ ...p, units: e.target.value as MeasureSystem })}>{Object.entries(SYSTEMS).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select></Field>
            <Field label={t("Country (optional)")}><select className="field" value={p.country ?? ""} onChange={(e) => setP({ ...p, country: e.target.value || null })}><option value="">{t("Not set")}</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
            <Field label={t("Region or city (optional)")}><input className="field" value={p.region ?? ""} maxLength={80} onChange={(e) => setP({ ...p, region: e.target.value || null })} /></Field>
          </div>
        </section>
        <section className="card p-6">
          <h2 className="text-2xl">{t("Allergies")}</h2>
          <p className="mb-3 mt-1 text-soft">{t("Recipes containing these are never suggested. Always read labels too: packaged food can hide allergens.")}</p>
          <div className="flex flex-wrap gap-2">{Object.entries(ALLERGENS).map(([k, l]) => <Chip key={k} active={p.allergies.includes(k)} onClick={() => flip("allergies", k)}>{t(l)}</Chip>)}{others.map((o) => <Chip key={o} active onClick={() => flip("allergies", o)}>{o}<X size={14} /></Chip>)}</div>
          <form className="mt-3 flex max-w-sm gap-2" onSubmit={(e) => { e.preventDefault(); addCustom(); }}><input className="field" value={custom} maxLength={40} onChange={(e) => setCustom(e.target.value)} placeholder={t("Something else, such as mango")} aria-label={t("Another allergy")} /><Button type="submit" variant="outline" disabled={!custom.trim()}>{t("Add")}</Button></form>
        </section>
        <section className="card p-6"><h2 className="mb-3 text-2xl">{t("Diet")}</h2><div className="flex flex-wrap gap-2">{Object.entries(DIETS).map(([k, l]) => <Chip key={k} active={p.dietary.includes(k)} onClick={() => flip("dietary", k)}>{t(l)}</Chip>)}</div></section>
        <section className="card space-y-5 p-6">
          <div><h2 className="mb-3 text-2xl">{t("Tastes and skills")}</h2><div className="flex flex-wrap gap-2">{cuisines.filter((c, i) => allCuisines || i < 14 || p.cuisines.includes(c)).map((c) => <Chip key={c} active={p.cuisines.includes(c)} onClick={() => flip("cuisines", c)}>{c}</Chip>)}{!allCuisines && cuisines.length > 14 && <button type="button" className="min-h-10 px-3 text-sm font-semibold text-leaf" onClick={() => setAllCuisines(true)}>{t("Show every cuisine")}</button>}</div><p className="mt-2 text-sm text-soft">{t("These come first. You'll still see food from everywhere.")}</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Cooking skill")}><select className="field" value={p.skill_level} onChange={(e) => setP({ ...p, skill_level: e.target.value as Profile["skill_level"] })}><option value="beginner">{t("Beginner")}</option><option value="intermediate">{t("Comfortable")}</option><option value="advanced">{t("Confident")}</option></select></Field>
          </div>
        </section>
        <section className="card p-6"><h2 className="text-2xl">{t("Your equipment")}</h2><p className="mb-3 mt-1 text-soft">{t("New recipes will use what you have.")}</p><div className="flex flex-wrap gap-2">{Object.entries(EQUIPMENT).map(([k, l]) => <Chip key={k} active={p.equipment.includes(k)} onClick={() => flip("equipment", k)}>{t(l)}</Chip>)}</div></section>
        {(dirty || welcome) && <div className="sticky bottom-24 z-20 lg:bottom-6"><Button size="lg" className="w-full shadow-lift" busy={saving} onClick={save}>{!welcome ? t("Save profile") : dirty ? t("Save and continue") : t("Continue")}</Button></div>}
        <section className="card p-6"><h2 className="mb-4 text-2xl">{t("Voice")}</h2><VoiceSettings /></section>
        <TutorialReplay />
        <section className="card p-6"><h2 className="mb-3 text-2xl">{t("Notifications")}</h2><AlertPermission /><p className="mt-3 text-sm text-soft">{t("Expiration reminders appear once a day when you open PantryChef.")}</p></section>
        <section className="card p-6"><h2 className="text-2xl">{t("Your data")}</h2><p className="mb-3 mt-1 text-soft">{t("Your pantry, lists and history are private to you.")}</p><div className="flex flex-wrap gap-3"><a href="/api/account/export" download className={buttonClass("secondary")}>{t("Download my data")}</a><Link href="/privacy" className={buttonClass("ghost")}>{t("Privacy")}</Link><Link href="/contribute" className={buttonClass("ghost")}>{t("Share a recipe")}</Link></div></section>
        <section className="flex flex-wrap justify-between gap-3 py-2"><form action={logOut}><Button type="submit" variant="outline"><LogOut size={17} />{t("Log out")}</Button></form><Button variant="ghost" className="text-clay" onClick={() => setDeleting(true)}>{t("Delete account")}</Button></section>
      </div>
      {deleting && (
        <Sheet title={t("Delete your account?")} onClose={() => setDeleting(false)}>
          <p>{t("This permanently deletes your pantry, recipes, shopping list, history and photos. It can't be undone.")}</p>
          <div className="mt-4"><Field label={t("Type DELETE to confirm")}><input className="field" value={confirm} autoComplete="off" onChange={(e) => setConfirm(e.target.value)} /></Field></div>
          <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setDeleting(false)}>{t("Cancel")}</Button><Button variant="danger" busy={saving} disabled={confirm !== "DELETE"} onClick={() => start(async () => { const r = await deleteAccount(); if (r && !r.ok) toast(r.error, "error"); })}>{t("Delete everything")}</Button></div>
        </Sheet>
      )}
    </div>
  );
}

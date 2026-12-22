"use client";
import { useRouter } from "next/navigation";
import { Camera, LogOut, User, X } from "lucide-react";
import { useState, useTransition } from "react";
import { logOut } from "@/app/actions/auth";
import { deleteAccount, saveProfile, setAvatar } from "@/app/actions/profile";
import type { Profile } from "@/lib/data/types";
import { ALLERGENS } from "@/lib/domain/catalog";
import { CUISINES } from "@/lib/domain/recipe";
import { DIETS } from "@/lib/domain/safety";
import { uploadPhoto } from "@/lib/upload";
import { AlertPermission } from "./timer-card";
import { Photo } from "./photo";
import { useToast } from "./toast";
import { Button, Chip, Field, PageHeader, Sheet, Spinner } from "./ui";
import { TutorialReplay } from "./tutorial";
import { VoiceSettings } from "./voice-settings";

export function ProfileView({ profile, email, avatarUrl, welcome }: { profile: Profile; email: string; avatarUrl: string | null; welcome: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const [p, setP] = useState(profile);
  const [custom, setCustom] = useState("");
  const [saving, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState("");
  const flip = (k: "dietary" | "allergies" | "cuisines", v: string) => setP((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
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
      toast(e instanceof Error ? e.message : "The photo didn't upload.", "error");
    }
    setUploading(false);
  };
  const save = () => start(async () => {
    if (welcome && !dirty) return router.push("/");
    const r = await saveProfile({ display_name: p.display_name, language: p.language, skill_level: p.skill_level, dietary: p.dietary, allergies: p.allergies, cuisines: p.cuisines as (typeof CUISINES)[number][] });
    toast(r.ok ? "Profile saved." : r.error, r.ok ? "ok" : "error");
    if (r.ok && welcome) router.push("/");
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={welcome ? "Welcome to PantryChef" : "Profile"} />
      {welcome && <p className="-mt-3 mb-6 text-lg text-soft">Tell me about allergies and tastes first, so every recipe is safe and worth making.</p>}
      <div className="space-y-5">
        <section className="card flex items-center gap-5 p-6">
          <label className="group relative cursor-pointer rounded-full focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-leaf">
            {avatarUrl ? <Photo src={avatarUrl} alt="Your profile picture" className="size-20 rounded-full object-cover" /> : <span className="grid size-20 place-items-center rounded-full bg-sage text-leaf-deep"><User size={32} /></span>}
            <span className="absolute -bottom-1 -right-1 grid size-9 place-items-center rounded-full bg-leaf text-white">{uploading ? <Spinner /> : <Camera size={17} />}</span>
            <span className="sr-only">Change profile picture</span><input type="file" accept="image/*" className="sr-only" disabled={uploading} onChange={(e) => void photo(e.target.files?.[0])} />
          </label>
          <div className="min-w-0 flex-1"><Field label="Name"><input className="field" value={p.display_name} maxLength={80} onChange={(e) => setP({ ...p, display_name: e.target.value })} /></Field><p className="mt-1.5 truncate text-sm text-soft">{email}</p></div>
        </section>
        <section className="card p-6">
          <h2 className="text-2xl">Allergies</h2>
          <p className="mb-3 mt-1 text-soft">Recipes containing these are never suggested. Always read labels too: packaged food can hide allergens.</p>
          <div className="flex flex-wrap gap-2">{Object.entries(ALLERGENS).map(([k, l]) => <Chip key={k} active={p.allergies.includes(k)} onClick={() => flip("allergies", k)}>{l}</Chip>)}{others.map((o) => <Chip key={o} active onClick={() => flip("allergies", o)}>{o}<X size={14} /></Chip>)}</div>
          <form className="mt-3 flex max-w-sm gap-2" onSubmit={(e) => { e.preventDefault(); addCustom(); }}><input className="field" value={custom} maxLength={40} onChange={(e) => setCustom(e.target.value)} placeholder="Something else, such as mango" aria-label="Another allergy" /><Button type="submit" variant="outline" disabled={!custom.trim()}>Add</Button></form>
        </section>
        <section className="card p-6"><h2 className="mb-3 text-2xl">Diet</h2><div className="flex flex-wrap gap-2">{Object.entries(DIETS).map(([k, l]) => <Chip key={k} active={p.dietary.includes(k)} onClick={() => flip("dietary", k)}>{l}</Chip>)}</div></section>
        <section className="card space-y-5 p-6">
          <div><h2 className="mb-3 text-2xl">Tastes and skills</h2><div className="flex flex-wrap gap-2">{CUISINES.map((c) => <Chip key={c} active={p.cuisines.includes(c)} onClick={() => flip("cuisines", c)}>{c}</Chip>)}</div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cooking skill"><select className="field" value={p.skill_level} onChange={(e) => setP({ ...p, skill_level: e.target.value as Profile["skill_level"] })}><option value="beginner">Beginner</option><option value="intermediate">Comfortable</option><option value="advanced">Confident</option></select></Field>
            <Field label="Language" hint="For new recipes and voice control. You can always speak Taglish."><select className="field" value={p.language} onChange={(e) => setP({ ...p, language: e.target.value as Profile["language"] })}><option value="en">English</option><option value="fil">Filipino</option><option value="taglish">Taglish</option></select></Field>
          </div>
        </section>
        {(dirty || welcome) && <div className="sticky bottom-24 z-20 lg:bottom-6"><Button size="lg" className="w-full shadow-lift" busy={saving} onClick={save}>{!welcome ? "Save profile" : dirty ? "Save and continue" : "Continue"}</Button></div>}
        <section className="card p-6"><h2 className="mb-4 text-2xl">Voice</h2><VoiceSettings /></section>
        <TutorialReplay />
        <section className="card p-6"><h2 className="mb-3 text-2xl">Notifications</h2><AlertPermission /><p className="mt-3 text-sm text-soft">Expiration reminders appear once a day when you open PantryChef.</p></section>
        <section className="flex flex-wrap justify-between gap-3 py-2"><form action={logOut}><Button type="submit" variant="outline"><LogOut size={17} />Log out</Button></form><Button variant="ghost" className="text-clay" onClick={() => setDeleting(true)}>Delete account</Button></section>
      </div>
      {deleting && (
        <Sheet title="Delete your account?" onClose={() => setDeleting(false)}>
          <p>This permanently deletes your pantry, recipes, shopping list, history and photos. It can&apos;t be undone.</p>
          <div className="mt-4"><Field label="Type DELETE to confirm"><input className="field" value={confirm} autoComplete="off" onChange={(e) => setConfirm(e.target.value)} /></Field></div>
          <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setDeleting(false)}>Cancel</Button><Button variant="danger" busy={saving} disabled={confirm !== "DELETE"} onClick={() => start(async () => { const r = await deleteAccount(); if (r && !r.ok) toast(r.error, "error"); })}>Delete everything</Button></div>
        </Sheet>
      )}
    </div>
  );
}

"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteLibraryRecipe, restoreVersion, saveLibraryRecipe, setTranslationReviewed } from "@/app/actions/admin";
import type { Cookbook, Country, LibraryRow, LibrarySource } from "@/lib/data/types";
import { KIND_KEYS, KINDS, type Kind } from "@/lib/domain/library";
import { TECHNIQUE_LABELS, type Technique } from "@/lib/domain/recipe";
import { formFromRecipe, reviewNotes } from "@/lib/domain/submission";
import { LANGUAGES } from "@/lib/i18n/languages";
import { postJson, uploadLibraryImage } from "@/lib/upload";
import { Photo } from "../photo";
import { EMPTY_FORM, RecipeFields } from "../recipe-fields";
import { useToast } from "../toast";
import { Button, Chip, Field, PageHeader } from "../ui";

export function RecipeEditor({ row, sources: saved, countries, cuisines, cookbooks, inBooks, versions, translations, duplicates, imageUrl, aiReady }: {
  row: LibraryRow | null; sources: LibrarySource[]; countries: Country[]; cuisines: { name: string; country_code: string | null }[]; cookbooks: Cookbook[]; inBooks: string[];
  versions: { version: number; title: string; changed_at: string }[]; translations: { lang: string; version: number; reviewed: boolean }[]; duplicates: { id: string; title: string }[]; imageUrl: string | null; aiReady: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [form, setForm] = useState(row ? { ...formFromRecipe(row.data), country_code: row.country_code } : EMPTY_FORM);
  const [meta, setMeta] = useState({ kind: (row?.kind ?? "home_version") as Kind, status: row?.status ?? ("draft" as LibraryRow["status"]), culture: row?.culture ?? "", country_region: row?.country_region ?? "", techniques: (row?.techniques ?? []) as Technique[], image_path: row?.image_path ?? null, image_credit: row?.image_credit ?? "", cookbooks: inBooks, verified: !!row?.verified_at });
  const [sources, setSources] = useState<LibrarySource[]>(saved);
  const [lang, setLang] = useState("es");
  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: string) => start(async () => { try { const r = await fn(); if (!r.ok) toast(r.error, "error"); else { if (done) toast(done); start(() => router.refresh()); } } catch (e) { toast(e instanceof Error ? e.message : "That didn't work.", "error"); } });
  const source = (i: number, p: Partial<LibrarySource>) => setSources((all) => all.map((s, n) => (n === i ? { ...s, ...p } : s)));
  /** Everything stays locked until the fresh copy is on screen, so nothing typed in between can be lost. */
  const refresh = () => start(() => router.refresh());
  const save = () => start(async () => {
    const r = await saveLibraryRecipe(row?.id ?? null, { form, meta: { ...meta, sources } });
    if (!r.ok) return toast(r.error, "error");
    toast("Recipe saved.");
    if (row) refresh(); else router.push(`/admin/recipes/${r.data.id}`);
  });
  const notes = row ? reviewNotes(row.data) : [];
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}><fieldset disabled={busy} className="min-w-0 max-w-3xl space-y-7">
      <PageHeader title={row ? row.title : "New recipe"} />
      {duplicates.length > 0 && <p className="rounded-xl bg-honey px-4 py-3 text-honey-ink">This may duplicate {duplicates.map((d, i) => <span key={d.id}>{i > 0 && ", "}<Link className="font-semibold underline" href={`/admin/recipes/${d.id}`}>{d.title}</Link></span>)}.</p>}
      {notes.length > 0 && <ul className="space-y-1 rounded-xl bg-honey px-4 py-3 text-honey-ink">{notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      <section className="card p-5"><RecipeFields value={form} onChange={setForm} countries={countries} cuisines={cuisines} /></section>
      <section className="card space-y-4 p-5"><h2 className="text-2xl">Origin and sources</h2>
        <Field label="Region or town"><input className="field" value={meta.country_region} maxLength={80} onChange={(e) => setMeta({ ...meta, country_region: e.target.value })} /></Field>
        <Field label="Cultural background"><textarea className="field" rows={3} maxLength={2000} value={meta.culture} onChange={(e) => setMeta({ ...meta, culture: e.target.value })} /></Field>
        {sources.map((s, i) => <div key={i} className="grid gap-2 rounded-2xl border border-line p-3 sm:grid-cols-2"><input className="field" aria-label={`Source ${i + 1} title`} placeholder="Book, article or person" value={s.title} onChange={(e) => source(i, { title: e.target.value })} /><input className="field" aria-label={`Source ${i + 1} link`} placeholder="https://… (optional)" value={s.url ?? ""} onChange={(e) => source(i, { url: e.target.value })} /><input className="field" aria-label={`Source ${i + 1} licence`} placeholder="Licence, or “Cited only”" value={s.license} onChange={(e) => source(i, { license: e.target.value })} /><div className="flex gap-2"><select className="field" aria-label={`Source ${i + 1} purpose`} value={s.role} onChange={(e) => source(i, { role: e.target.value as LibrarySource["role"] })}><option value="evidence">Checked against this</option><option value="content">Text comes from this</option></select><Button variant="ghost" size="sm" onClick={() => setSources((all) => all.filter((_, n) => n !== i))}>Remove</Button></div></div>)}
        <Button variant="outline" size="sm" onClick={() => setSources((s) => [...s, { title: "", url: "", license: "", role: "evidence" }])}>Add a source</Button>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5 accent-leaf" checked={meta.verified} onChange={(e) => setMeta({ ...meta, verified: e.target.checked, kind: !e.target.checked && ["traditional", "regional"].includes(meta.kind) ? "home_version" : meta.kind })} /><span>I checked this recipe and its origin against the sources above. Changing the recipe later removes this mark.</span></label>
      </section>
      <section className="card space-y-4 p-5"><h2 className="text-2xl">Publishing</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="What it claims to be" hint={KINDS[meta.kind].hint}><select className="field" value={meta.kind} onChange={(e) => setMeta({ ...meta, kind: e.target.value as Kind })}>{KIND_KEYS.map((k) => <option key={k} value={k} disabled={["traditional", "regional"].includes(k) && !meta.verified}>{KINDS[k].label}</option>)}</select></Field>
          <Field label="Status"><select className="field" value={meta.status} onChange={(e) => setMeta({ ...meta, status: e.target.value as LibraryRow["status"] })}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></Field>
        </div>
        <div><p className="mb-2 text-sm font-semibold">Techniques</p><div className="flex flex-wrap gap-2">{Object.entries(TECHNIQUE_LABELS).map(([k, l]) => <Chip key={k} active={meta.techniques.includes(k as Technique)} onClick={() => setMeta({ ...meta, techniques: meta.techniques.includes(k as Technique) ? meta.techniques.filter((x) => x !== k) : [...meta.techniques, k as Technique] })}>{l}</Chip>)}</div></div>
        <div><p className="mb-2 text-sm font-semibold">Cookbooks</p><div className="flex flex-wrap gap-2">{cookbooks.map((b) => <Chip key={b.slug} active={meta.cookbooks.includes(b.slug)} onClick={() => setMeta({ ...meta, cookbooks: meta.cookbooks.includes(b.slug) ? meta.cookbooks.filter((x) => x !== b.slug) : [...meta.cookbooks, b.slug] })}>{b.title}</Chip>)}</div></div>
        <div className="flex flex-wrap items-end gap-4">{imageUrl && meta.image_path === row?.image_path && <Photo src={imageUrl} alt="" className="h-24 w-36 rounded-xl object-cover" />}
          <Field label="Photo"><input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) start(async () => { try { const path = await uploadLibraryImage(f); setMeta((m) => ({ ...m, image_path: path })); toast("Photo uploaded. Save the recipe to use it."); } catch (x) { toast(x instanceof Error ? x.message : "The photo didn't upload.", "error"); } }); }} /></Field>
          <Field label="Photo credit"><input className="field" maxLength={200} value={meta.image_credit} onChange={(e) => setMeta({ ...meta, image_credit: e.target.value })} /></Field></div>
        <div className="flex flex-wrap gap-3"><Button type="submit" size="lg" busy={busy}>Save recipe</Button>{row && <Button variant="ghost" className="text-clay" disabled={busy} onClick={() => { if (confirm(`Delete “${row.title}” and its history for good?`)) run(() => deleteLibraryRecipe(row.id)); }}>Delete</Button>}</div>
      </section>
      {row && <section className="card space-y-3 p-5"><h2 className="text-2xl">Translations</h2><p className="text-soft">These are shown to everyone. Without one, each reader gets an automatic translation the first time they open the recipe.</p>
        <ul className="divide-y divide-line">{translations.map((x) => <li key={x.lang} className="flex items-center justify-between gap-3 py-2"><span>{LANGUAGES.find((l) => l.code === x.lang)?.name}{x.version !== row.version && <span className="text-clay">, out of date and hidden</span>}</span><label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-leaf" disabled={busy} checked={x.reviewed} onChange={(e) => run(() => setTranslationReviewed(row.id, x.lang, e.target.checked))} />Checked by a speaker</label></li>)}</ul>
        <div className="flex gap-2"><select className="field w-auto" aria-label="Translate to" value={lang} onChange={(e) => setLang(e.target.value)}>{LANGUAGES.filter((l) => l.code !== "en").map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select><Button variant="secondary" busy={busy} disabled={!aiReady} onClick={() => run(async () => { await postJson("/api/admin/translate", { recipeId: row.id, lang }); return { ok: true }; }, "Translated.")}>Translate with AI</Button></div>{!aiReady && <p className="text-sm text-soft">Needs the OpenAI key on the server.</p>}</section>}
      {versions.length > 0 && <section className="card p-5"><h2 className="mb-2 text-2xl">History</h2><p className="mb-2 text-soft">Now on version {row!.version}.</p><ul className="divide-y divide-line">{versions.map((v) => <li key={v.version} className="flex items-center justify-between gap-3 py-2"><span>Version {v.version}, replaced <time suppressHydrationWarning>{new Date(v.changed_at).toLocaleString()}</time></span><Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => restoreVersion(row!.id, v.version), "Restored.")}>Restore</Button></li>)}</ul></section>}
    </fieldset></form>
  );
}

"use client";
import { useState, useTransition } from "react";
import { deleteCookbook, deleteCuisine, saveCookbook, saveCountry, saveCuisine } from "@/app/actions/admin";
import type { Cookbook } from "@/lib/data/types";
import { useToast } from "../toast";
import { Button, Field, PageHeader } from "../ui";

type Book = Cookbook & { published: boolean };
const BLANK: Omit<Book, "slug"> & { slug: string | null } = { slug: null, title: "", description: "", background: "", country_code: null, region_code: null, published: true };
export function PlacesEditor({ countries, cuisines, regions, books }: { countries: { code: string; name: string; food_notes: string; regions: string[] }[]; cuisines: { name: string; country_code: string | null; description: string }[]; regions: { code: string; name: string }[]; books: Book[] }) {
  const toast = useToast();
  const [busy, start] = useTransition();
  const [code, setCode] = useState("");
  const [place, setPlace] = useState({ food_notes: "", regions: "" });
  const [food, setFood] = useState({ name: "", country_code: null as string | null, description: "" });
  const [book, setBook] = useState(BLANK);
  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) => start(async () => { const r = await fn(); toast(r.ok ? "Saved." : r.error, r.ok ? "ok" : "error"); if (r.ok) after?.(); });
  const country = (label: string, value: string | null, set: (v: string | null) => void) => <Field label={label}><select className="field" value={value ?? ""} onChange={(e) => set(e.target.value || null)}><option value="">None</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>;
  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title="Places and cookbooks" />
      <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); run(() => saveCountry({ code, food_notes: place.food_notes, regions: place.regions.split("\n").map((r) => r.trim()).filter(Boolean) })); }}>
        <h2 className="text-2xl">Country</h2>
        <Field label="Country to edit"><select className="field" value={code} onChange={(e) => { const c = countries.find((x) => x.code === e.target.value); setCode(e.target.value); setPlace({ food_notes: c?.food_notes ?? "", regions: c?.regions.join("\n") ?? "" }); }}><option value="">Choose…</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
        {code && <><Field label="About the food here"><textarea className="field" rows={4} maxLength={2000} value={place.food_notes} onChange={(e) => setPlace({ ...place, food_notes: e.target.value })} /></Field><Field label="Regional and local traditions, one per line"><textarea className="field" rows={4} value={place.regions} onChange={(e) => setPlace({ ...place, regions: e.target.value })} /></Field><Button type="submit" busy={busy}>Save country</Button></>}
      </form>
      <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); run(() => saveCuisine(food)); }}>
        <h2 className="text-2xl">Cuisine</h2>
        <Field label="Cuisine to edit"><select className="field" value={cuisines.some((c) => c.name === food.name) ? food.name : ""} onChange={(e) => setFood(cuisines.find((c) => c.name === e.target.value) ?? { name: "", country_code: null, description: "" })}><option value="">New cuisine</option>{cuisines.map((c) => <option key={c.name}>{c.name}</option>)}</select></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Name"><input className="field" required maxLength={60} value={food.name} onChange={(e) => setFood({ ...food, name: e.target.value })} /></Field>{country("Cuisine's country", food.country_code, (v) => setFood({ ...food, country_code: v }))}</div>
        <Field label="Description"><textarea className="field" rows={3} maxLength={2000} value={food.description} onChange={(e) => setFood({ ...food, description: e.target.value })} /></Field>
        <div className="flex gap-2"><Button type="submit" busy={busy}>Save cuisine</Button>{cuisines.some((c) => c.name === food.name) && <Button variant="ghost" className="text-clay" disabled={busy} onClick={() => { if (confirm(`Remove ${food.name}?`)) run(() => deleteCuisine(food.name), () => setFood({ name: "", country_code: null, description: "" })); }}>Remove</Button>}</div>
      </form>
      <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); run(() => saveCookbook(book), () => { if (!book.slug) setBook(BLANK); }); }}>
        <h2 className="text-2xl">Cookbook</h2><p className="text-soft">Choose which recipes belong to a cookbook on each recipe&apos;s own page.</p>
        <Field label="Cookbook to edit"><select className="field" value={book.slug ?? ""} onChange={(e) => setBook(books.find((b) => b.slug === e.target.value) ?? BLANK)}><option value="">New cookbook</option>{books.map((b) => <option key={b.slug} value={b.slug}>{b.title}</option>)}</select></Field>
        <Field label="Title"><input className="field" required maxLength={120} value={book.title} onChange={(e) => setBook({ ...book, title: e.target.value })} /></Field>
        <Field label="Short description"><textarea className="field" rows={2} maxLength={1000} value={book.description} onChange={(e) => setBook({ ...book, description: e.target.value })} /></Field>
        <Field label="Cultural background"><textarea className="field" rows={3} maxLength={4000} value={book.background} onChange={(e) => setBook({ ...book, background: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">{country("Cookbook's country", book.country_code, (v) => setBook({ ...book, country_code: v }))}<Field label="World region"><select className="field" value={book.region_code ?? ""} onChange={(e) => setBook({ ...book, region_code: e.target.value || null })}><option value="">None</option>{regions.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select></Field></div>
        <label className="flex items-center gap-3"><input type="checkbox" className="size-5 accent-leaf" checked={book.published} onChange={(e) => setBook({ ...book, published: e.target.checked })} />Visible to everyone</label>
        <div className="flex gap-2"><Button type="submit" busy={busy}>Save cookbook</Button>{book.slug && <Button variant="ghost" className="text-clay" disabled={busy} onClick={() => { if (confirm(`Remove ${book.title}? Its recipes stay in the library.`)) run(() => deleteCookbook(book.slug!), () => setBook(BLANK)); }}>Remove</Button>}</div>
      </form>
    </div>
  );
}

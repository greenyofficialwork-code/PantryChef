"use client";
import { useState, useTransition } from "react";
import { importRecipes } from "@/app/actions/admin";
import { useToast } from "../toast";
import { Button, Field } from "../ui";

const EXAMPLE = `[{
  "title": "Simple Lentil Soup", "description": "A warming soup of red lentils.", "country_code": "TR", "cuisine": "Turkish",
  "servings": 4, "prep_minutes": 10, "cook_minutes": 30,
  "ingredients": ["250 g Red lentils", "1 pcs Onion, chopped", "1200 ml Water"],
  "steps": ["Soften the onion.", "Add the lentils and water and simmer for 20 minutes."]
}]`;
export function ImportForm() {
  const toast = useToast();
  const [busy, start] = useTransition();
  const [v, setV] = useState({ json: "", source: "", license: "", permitted: false });
  const [result, setResult] = useState<{ added: string[]; skipped: string[] } | null>(null);
  return (
    <form className="max-w-3xl space-y-5" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await importRecipes(v); if (r.ok) setResult(r.data); else toast(r.error, "error"); }); }}>
      <p className="text-soft">For public-domain text, openly licensed collections, and datasets you have permission to use. Recipes arrive as drafts, with their source and licence attached. Recipes already in the library are skipped.</p>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Source"><input className="field" required maxLength={300} value={v.source} onChange={(e) => setV({ ...v, source: e.target.value })} placeholder="Name of the book or dataset" /></Field><Field label="Licence name"><input className="field" required maxLength={200} value={v.license} onChange={(e) => setV({ ...v, license: e.target.value })} placeholder="CC BY-SA 4.0" /></Field></div>
      <Field label="Recipes (JSON)" hint="Up to 200 at a time."><textarea className="field font-mono text-sm" rows={14} required spellCheck={false} placeholder={EXAMPLE} value={v.json} onChange={(e) => setV({ ...v, json: e.target.value })} /></Field>
      <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5 accent-leaf" checked={v.permitted} onChange={(e) => setV({ ...v, permitted: e.target.checked })} /><span>This licence or permission allows PantryChef to publish these recipes, and I&apos;ve given the credit it asks for.</span></label>
      <Button type="submit" size="lg" busy={busy} disabled={!v.permitted}>Import as drafts</Button>
      {result && <div role="status" className="card p-5"><p className="font-semibold">Added {result.added.length}, skipped {result.skipped.length}.</p>{result.skipped.length > 0 && <ul className="mt-2 space-y-1 text-[15px] text-soft">{result.skipped.map((s) => <li key={s}>{s}</li>)}</ul>}</div>}
    </form>
  );
}

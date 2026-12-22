"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { finishCooking } from "@/app/actions/cooking";
import type { RecipeRow } from "@/lib/data/types";
import { pantryUsage, type RecipeMatch } from "@/lib/domain/matching";
import { formatQuantity } from "@/lib/domain/units";
import { Stars } from "./stars";
import { useToast } from "./toast";
import { Button, Field, Sheet } from "./ui";

export function FinishCooking({ recipe, sessionId, match, onClose }: { recipe: RecipeRow; sessionId: string | null; match: RecipeMatch; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  // Two recipe lines can draw on one pantry item, so combine them.
  const usage = [...pantryUsage(match).reduce((m, u) => {
    const prev = m.get(u.id);
    return m.set(u.id, prev && prev.after != null && u.after != null ? { ...prev, after: Math.max(0, prev.after - (u.before - u.after)) } : (prev ?? u));
  }, new Map<string, ReturnType<typeof pantryUsage>[number]>()).values()];
  const [used, setUsed] = useState(() => new Set(usage.map((u) => u.id)));
  const [rating, setRating] = useState(recipe.rating);
  const [notes, setNotes] = useState(recipe.notes);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!sessionId) return toast("Still saving your session. Try again in a moment.", "error");
    setBusy(true);
    const res = await finishCooking({ sessionId, recipeId: recipe.id, rating, notes, pantry: usage.filter((u) => used.has(u.id)).map(({ id, after }) => ({ id, after })) }).catch(() => ({ ok: false as const, error: "You seem to be offline. Your progress is still here." }));
    setBusy(false);
    if (!res.ok) return toast(res.error, "error");
    toast("Saved to your cooking history.");
    router.push(`/recipes/${recipe.id}`);
  };
  return (
    <Sheet title="Great work, chef!" onClose={onClose}>
      <div className="space-y-6">
        <div><p className="mb-1 font-semibold">How was it?</p><Stars value={rating} onChange={setRating} /></div>
        <Field label="Notes for next time"><textarea className="field" rows={3} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Less salt, more garlic…" /></Field>
        {usage.length > 0 && (
          <fieldset>
            <legend className="font-semibold">Update your pantry</legend>
            <p className="mb-2 text-sm text-soft">Untick anything you didn&apos;t use.</p>
            <ul className="divide-y divide-line">
              {usage.map((u) => (
                <li key={u.id}><label className="flex min-h-12 items-center gap-3 py-1.5">
                  <input type="checkbox" className="size-5 accent-leaf" checked={used.has(u.id)} onChange={() => setUsed((s) => { const n = new Set(s); if (!n.delete(u.id)) n.add(u.id); return n; })} />
                  <span className="flex-1">{u.name}</span>
                  <span className="text-sm text-soft">{u.after == null ? "amount unchanged" : `${formatQuantity(u.before, u.unit)} → ${u.after === 0 ? "used up" : formatQuantity(u.after, u.unit)}`}</span>
                </label></li>
              ))}
            </ul>
          </fieldset>
        )}
        <Button size="lg" className="w-full" busy={busy} onClick={save}>Save and finish</Button>
      </div>
    </Sheet>
  );
}

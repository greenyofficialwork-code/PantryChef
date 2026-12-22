"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addAiRecipe } from "@/app/actions/admin";
import { useToast } from "../toast";
import { Button } from "../ui";

export function AiPicker({ recipes }: { recipes: { id: string; title: string }[] }) {
  const [id, setId] = useState("");
  const [busy, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  if (!recipes.length) return null;
  return <div className="mb-5 flex flex-wrap gap-2"><select className="field w-auto max-w-full" aria-label="Your AI recipes" value={id} onChange={(e) => setId(e.target.value)}><option value="">Add one of your own AI recipes…</option>{recipes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select><Button variant="secondary" busy={busy} disabled={!id} onClick={() => start(async () => { const r = await addAiRecipe(id); if (r.ok) router.push(`/admin/recipes/${r.data.id}`); else toast(r.error, "error"); })}>Copy to drafts</Button></div>;
}

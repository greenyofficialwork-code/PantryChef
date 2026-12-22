import Link from "next/link";
import { AiPicker } from "@/components/admin/ai-picker";
import { buttonClass } from "@/components/button-class";
import { PageHeader } from "@/components/ui";
import type { LibraryRow } from "@/lib/data/types";
import { KINDS } from "@/lib/domain/library";
import { slug } from "@/lib/domain/catalog";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Admin: recipes" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { q, status } = await searchParams;
  const db = await supabaseServer();
  let query = db.from("library_recipes").select("id, title, cuisine, kind, status, country_code, updated_at").order("updated_at", { ascending: false }).limit(200);
  if (q) query = query.ilike("search_text", `%${slug(q)}%`);
  if (status) query = query.eq("status", status);
  const [{ data }, { data: mine }] = await Promise.all([query.returns<LibraryRow[]>(), db.from("recipes").select("id, title").eq("source", "ai").order("created_at", { ascending: false }).limit(50).returns<{ id: string; title: string }[]>()]);
  return (
    <>
      <PageHeader title="Recipes"><Link href="/admin/recipes/new" className={buttonClass()}>Add a recipe</Link></PageHeader>
      <form className="mb-5 flex flex-wrap gap-2"><input name="q" className="field max-w-xs" defaultValue={q} placeholder="Search" aria-label="Search" /><select name="status" defaultValue={status ?? ""} className="field w-auto" aria-label="Status"><option value="">Any status</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select><button className={buttonClass("secondary")}>Show</button></form>
      <AiPicker recipes={mine ?? []} />
      <ul className="card divide-y divide-line">{(data ?? []).map((r) => <li key={r.id}><Link href={`/admin/recipes/${r.id}`} className="flex flex-wrap justify-between gap-x-4 px-5 py-3 hover:bg-sand/40"><strong className="font-semibold">{r.title}</strong><span className="text-soft">{[r.cuisine, KINDS[r.kind].label, r.status].join(", ")}</span></Link></li>)}</ul>
    </>
  );
}

import type { Submission } from "@/app/actions/admin";
import { ReviewButtons } from "@/components/admin/review-buttons";
import { Photo } from "@/components/photo";
import { PageHeader } from "@/components/ui";
import { signPaths } from "@/lib/data/queries";
import type { LibraryRow } from "@/lib/data/types";
import { ALLERGENS } from "@/lib/domain/catalog";
import { findDuplicates } from "@/lib/domain/library";
import { violatesAllergies } from "@/lib/domain/safety";
import { lineText, readSubmission, reviewNotes } from "@/lib/domain/submission";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Admin: submissions" };
export default async function Page() {
  const db = await supabaseServer();
  const [{ data, count }, { data: library }] = await Promise.all([db.from("recipe_submissions").select("*", { count: "exact" }).eq("status", "pending").order("created_at").limit(50).returns<Submission[]>(), db.from("library_recipes").select("slug, title, data, country_code").limit(5000).returns<LibraryRow[]>()]);
  const list = (data ?? []).map((s) => ({ ...s, data: readSubmission(s.data) }));
  const photos = await signPaths(list.map((s) => s.photo_path));
  const names = new Intl.DisplayNames("en", { type: "region" });
  return (
    <>
      <PageHeader title="Submissions" />
      {(count ?? 0) > list.length && <p className="mb-5 text-soft">Showing the {list.length} oldest of {count}.</p>}
      {!list.length && <p className="text-soft">Nothing is waiting for review.</p>}
      <div className="space-y-6">{list.map(({ data: recipe, ...s }) => {
        if (!recipe) return <article key={s.id} className="card space-y-4 p-6"><h2 className="text-2xl">{s.title}</h2><p className="text-soft">This one wasn&apos;t sent with the form and can&apos;t be read, so it can only be rejected.</p><ReviewButtons id={s.id} /></article>;
        const same = findDuplicates({ data: recipe, country_code: s.country_code }, library ?? []);
        const foods = recipe.ingredients.map((i) => i.name);
        const allergens = Object.entries(ALLERGENS).filter(([k]) => violatesAllergies(foods, [k]).length).map(([, l]) => l);
        const notes = [...reviewNotes(recipe), ...(same.length ? [`May duplicate ${same.map((d) => d.title).join(", ")}.`] : [])];
        return (
          <article key={s.id} className="card space-y-4 p-6">
            <header><h2 className="text-2xl">{s.title}{s.local_title && <span className="text-soft"> ({s.local_title})</span>}</h2><p className="text-soft">{[names.of(s.country_code), s.country_region, recipe.cuisine, `serves ${recipe.servings}`, `${recipe.total_minutes} min`].filter(Boolean).join(", ")}. Credit: {s.credit_name}</p></header>
            {s.photo_path && photos.get(s.photo_path) && <Photo src={photos.get(s.photo_path)!} alt="" className="max-h-72 rounded-2xl object-cover" />}
            {notes.length > 0 && <ul className="space-y-1 rounded-xl bg-honey px-4 py-3 text-honey-ink">{notes.map((n) => <li key={n}>{n}</li>)}</ul>}
            <p>{recipe.description}</p>{s.culture && <p className="text-soft">{s.culture}</p>}<p><strong className="font-semibold">Where it comes from:</strong> {s.source_note}</p>
            <div className="grid gap-6 sm:grid-cols-[2fr_3fr]"><div><ul className="space-y-1">{recipe.ingredients.map((i, n) => <li key={n}>{lineText(i)}</li>)}</ul><p className="mt-3 text-[15px] text-soft">Allergens found: {allergens.join(", ") || "none"}</p></div><ol className="list-decimal space-y-2 ps-5">{recipe.steps.map((x) => <li key={x.number}><strong className="font-semibold">{x.title}.</strong> {x.instruction}{x.safety_note && <span className="block text-honey-ink">{x.safety_note}</span>}</li>)}</ol></div>
            <ReviewButtons id={s.id} />
          </article>
        );
      })}</div>
    </>
  );
}

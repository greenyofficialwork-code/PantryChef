import { getUser, supabaseServer } from "@/lib/supabase/server";

const TABLES = ["profiles", "pantry_items", "recipes", "collections", "collection_recipes", "shopping_items", "cooking_sessions", "chat_messages", "recipe_submissions"] as const;
/** Everything PantryChef holds about the signed-in person, as one JSON file. */
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const db = await supabaseServer();
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), email: user.email, note: "Photo paths refer to files in your private folder. Ask for them if you need copies." };
  for (const table of TABLES) {
    const rows: unknown[] = [];
    // Administrators can read everyone's submissions, so ask for this person's own.
    for (let from = 0; ; from += 1000) {
      let q = db.from(table).select("*").range(from, from + 999);
      if (table === "recipe_submissions") q = q.eq("user_id", user.id);
      const { data, error } = await q;
      if (error) return Response.json({ error: "The export didn't work. Please try again." }, { status: 500 });
      rows.push(...data);
      if (data.length < 1000) break;
    }
    out[table] = rows;
  }
  return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="pantrychef-data.json"', "cache-control": "no-store" } });
}

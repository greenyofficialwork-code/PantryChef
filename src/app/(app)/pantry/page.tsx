import { PantryView } from "@/components/pantry-view";
import { isAiConfigured } from "@/lib/ai";
import { getPantry, signPaths } from "@/lib/data/queries";
import { getToday, requireUser } from "@/lib/supabase/server";

export const metadata = { title: "My Pantry" };
export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const [{ show }, user, items, today] = await Promise.all([searchParams, requireUser(), getPantry(), getToday()]);
  const urls = await signPaths(items.map((i) => i.photo_path));
  return <PantryView items={items.map((i) => ({ ...i, photoUrl: (i.photo_path && urls.get(i.photo_path)) || null }))} today={today} userId={user.id} aiReady={isAiConfigured()} initialShow={show === "expiring" || show === "expired" ? show : "all"} />;
}

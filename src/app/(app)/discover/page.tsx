import { DiscoverView } from "@/components/discover-view";
import { isAiConfigured } from "@/lib/ai";
import { getCookbookCards, getPantry, getRecipes, toCards } from "@/lib/data/queries";

export const metadata = { title: "Discover Recipes" };
export const maxDuration = 240;
export default async function Page({ searchParams }: { searchParams: Promise<{ go?: string; q?: string }> }) {
  const [{ go, q }, cookbook, rows, pantry] = await Promise.all([searchParams, getCookbookCards(), getRecipes("recent", 3), getPantry()]);
  return <DiscoverView cookbook={cookbook} recent={await toCards(rows)} aiReady={isAiConfigured()} stocked={pantry.filter((p) => p.quantity > 0).length} autoStart={go === "1"} request={(q ?? "").slice(0, 300)} />;
}

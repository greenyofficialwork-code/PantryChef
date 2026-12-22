import { LibraryView } from "@/components/library-view";
import { getCollections, getRecipes, getSessions, toCards } from "@/lib/data/queries";

export const metadata = { title: "Favorites" };
const KIND = { favorites: "favorites", viewed: "viewed", generated: "recent", collections: "all" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams;
  const tab = raw === "history" || (raw && raw in KIND) ? (raw as keyof typeof KIND | "history") : "favorites";
  const [cards, collections, sessions] = await Promise.all([
    tab === "history" ? [] : getRecipes(KIND[tab], tab === "collections" ? 500 : 60).then(toCards),
    tab === "collections" ? getCollections() : [],
    tab === "history" ? getSessions(100) : [],
  ]);
  return <LibraryView tab={tab} cards={cards} collections={collections} sessions={sessions} />;
}

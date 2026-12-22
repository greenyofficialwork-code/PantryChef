import { PageHeader } from "@/components/ui";
import { BookCard } from "@/components/world-cards";
import { getCookbooks } from "@/lib/data/world";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Global cookbooks" };
export default async function Page() {
  const [t, books] = await Promise.all([getT(), getCookbooks()]);
  return <><PageHeader title={t("Global cookbooks")} /><div className="grid gap-4 md:grid-cols-2">{books.map((b) => <BookCard key={b.slug} book={b} t={t} />)}</div></>;
}

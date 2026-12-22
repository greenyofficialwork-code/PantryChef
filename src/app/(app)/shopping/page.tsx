import { ShoppingView } from "@/components/shopping-view";
import { getShopping } from "@/lib/data/queries";
import { getToday } from "@/lib/supabase/server";

export const metadata = { title: "Shopping List" };
export default async function Page() {
  const [items, today] = await Promise.all([getShopping(), getToday()]);
  return <ShoppingView items={items} today={today} />;
}

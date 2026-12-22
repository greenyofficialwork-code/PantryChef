import Link from "next/link";
import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/data/world";

const LINKS = [["/admin", "Overview"], ["/admin/submissions", "Submissions"], ["/admin/recipes", "Recipes"], ["/admin/places", "Places and cookbooks"], ["/admin/ingredients", "Ingredients"], ["/admin/import", "Import"]];
/** For everyone else this page doesn't exist. The database enforces the same rule. English only, for now. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) notFound();
  return <div lang="en" dir="ltr"><nav aria-label="Admin" className="no-scrollbar -mx-4 mb-7 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">{LINKS.map(([href, label]) => <Link key={href} href={href} className="flex min-h-12 shrink-0 items-center px-3 font-semibold text-soft hover:text-ink">{label}</Link>)}</nav>{children}</div>;
}

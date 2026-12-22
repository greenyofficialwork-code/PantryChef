"use client";
import { useT } from "@/components/i18n";
import { ChefHat, Compass, Globe, Heart, Home, Refrigerator, ShieldCheck, ShoppingBasket, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

const LINKS = [
  { href: "/", label: "Home", short: "Home", icon: Home },
  { href: "/pantry", label: "My Pantry", short: "Pantry", icon: Refrigerator },
  { href: "/discover", label: "Discover Recipes", short: "Discover", icon: Compass },
  { href: "/explore", label: "Explore the World", short: "Explore", icon: Globe },
  { href: "/favorites", label: "Favorites", short: "Favorites", icon: Heart },
  { href: "/shopping", label: "Shopping List", short: "Shopping", icon: ShoppingBasket },
  { href: "/profile", label: "Profile", short: "Profile", icon: User },
];

export const Logo = ({ className }: { className?: string }) => (
  <span className={cx("inline-flex items-center gap-2 font-display text-xl", className)}>
    <span className="grid size-9 place-items-center rounded-full bg-leaf text-white"><ChefHat size={20} /></span>PantryChef
  </span>
);

export function AppNav({ admin }: { admin: boolean }) {
  const t = useT();
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href) || (href === "/explore" && path.startsWith("/cookbooks")) || (href === "/discover" && path.startsWith("/recipes")));
  const ask = path.startsWith("/assistant");
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col px-5 py-7 lg:flex">
        <Link href="/" className="mb-8 px-2"><Logo /></Link>
        <nav aria-label={t("Main")} className="space-y-1">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={cx("flex min-h-12 items-center gap-3 rounded-2xl px-4 font-medium transition-colors", active(href) ? "bg-card text-leaf-deep shadow-card" : "text-soft hover:bg-sand/60 hover:text-ink")}>
              <Icon size={20} />{t(label)}
            </Link>
          ))}
        </nav>
        {admin && <Link href="/admin" className="mt-1 flex min-h-12 items-center gap-3 rounded-2xl px-4 font-medium text-soft hover:bg-sand/60 hover:text-ink"><ShieldCheck size={20} />Admin</Link>}
        <Link href="/assistant" aria-current={ask ? "page" : undefined} className={cx("mt-auto flex min-h-14 items-center gap-3 rounded-2xl px-4 font-semibold transition-colors", ask ? "bg-leaf text-white" : "bg-sage text-leaf-deep hover:bg-[#d2dcc5]")}>
          <ChefHat size={20} />{t("Ask PantryChef")}
        </Link>
      </aside>
      <header className="flex items-center justify-between px-4 pb-1 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 lg:hidden">
        <Link href="/" aria-label={t("PantryChef home")}><Logo /></Link>
        <div className="flex items-center gap-1"><Link href="/assistant" className="flex min-h-11 items-center gap-2 rounded-full bg-sage px-4 text-sm font-semibold text-leaf-deep">{t("Ask the chef")}</Link><Link href="/profile" aria-label={t("Profile")} aria-current={active("/profile") ? "page" : undefined} className="grid size-11 place-items-center rounded-full text-soft aria-[current]:text-leaf"><User size={22} /></Link></div>
      </header>
      <nav aria-label={t("Main")} className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-xl grid-cols-6">
          {LINKS.filter((l) => l.href !== "/profile").map(({ href, short, icon: Icon }) => (
            <li key={href}>
              <Link href={href} aria-current={active(href) ? "page" : undefined} className={cx("flex min-h-15 flex-col items-center justify-center gap-1 text-[11px] font-semibold", active(href) ? "text-leaf" : "text-soft")}>
                <span className={cx("grid h-7 w-12 place-items-center rounded-full transition-colors", active(href) && "bg-sage")}><Icon size={20} /></span><span className="max-w-full truncate px-0.5">{t(short)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

import { ArrowRight, ChefHat, ShoppingBasket } from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { ActiveTimers } from "@/components/home-parts";
import { CardGrid, RecipeCard } from "@/components/recipe-card";
import { FirstVisitTour } from "@/components/tutorial";
import { ExpiryReminder } from "@/components/expiry-reminder";
import { getCookbookCards, getPantry, getProfile, getRecipes, getSessions, getShopping, toCards } from "@/lib/data/queries";
import { expiryLabel, freshness } from "@/lib/domain/expiry";
import { rankRecipes } from "@/lib/domain/matching";
import { getToday } from "@/lib/supabase/server";

function greeting(tz?: string) {
  let hour = 12;
  try {
    hour = Number(new Intl.DateTimeFormat("en", { hour: "numeric", hourCycle: "h23", timeZone: tz ? decodeURIComponent(tz) : "UTC" }).format(new Date()));
  } catch {
    // Unknown time zone: fall through to the neutral greeting.
  }
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default async function Home() {
  const [profile, pantry, today, all, viewedRows, favoriteRows, shopping, cookbook, sessions] = await Promise.all([
    getProfile(), getPantry(), getToday(), getRecipes("all", 40), getRecipes("viewed", 3), getRecipes("favorites", 3), getShopping(), getCookbookCards(), getSessions(5),
  ]);
  const [mine, viewed, favorites] = await Promise.all([toCards(all), toCards(viewedRows), toCards(favoriteRows)]);
  const urgent = pantry.filter((p) => p.quantity > 0 && ["expired", "today", "soon"].includes(freshness(p.expires_on, today))).sort((a, b) => a.expires_on!.localeCompare(b.expires_on!));
  const opened = new Set(mine.map((m) => m.slug));
  const safe = mine.filter((m) => !m.conflicts.length);
  const recommended = rankRecipes([...safe, ...cookbook.filter((c) => !opened.has(c.slug))], profile).slice(0, 3);
  const toBuy = shopping.filter((s) => !s.purchased_at).length;
  const active = sessions.find((s) => s.status === "active" && s.recipe_id);
  const stocked = pantry.filter((p) => p.quantity > 0).length;

  return (
    <>
      {!profile.tutorials_seen.includes("welcome") && <FirstVisitTour stocked={stocked > 0} />}
    <div className="space-y-10">
      <section className="rise relative overflow-hidden rounded-[1.75rem] bg-leaf px-6 py-9 text-white sm:px-10 sm:py-12">
        <p className="text-lg text-white/85">{greeting((await cookies()).get("tz")?.value)}{profile.display_name && `, ${profile.display_name.split(" ")[0]}`}.</p>
        <h1 className="mt-2 max-w-xl text-4xl sm:text-5xl">What can I cook today?</h1>
        <p className="mt-3 max-w-md text-white/85">{stocked ? `Ideas from the ${stocked} ingredient${stocked === 1 ? "" : "s"} you already have.` : "Tell me what's in your kitchen and I'll take it from there."}</p>
        <Link href={stocked ? "/discover?go=1" : "/pantry"} className="mt-7 inline-flex min-h-14 items-center gap-2.5 rounded-full bg-card px-7 text-lg font-semibold text-leaf-deep transition-colors hover:bg-white"><ChefHat size={22} />{stocked ? "What Can I Cook Today?" : "Fill my pantry"}</Link>
      </section>

      {active && (
        <Link href={`/cook/${active.recipe_id}`} className="card flex items-center justify-between gap-4 p-5 hover:shadow-lift">
          <span><span className="block text-sm text-soft">Still cooking</span><strong className="font-display text-xl font-normal">{active.recipe_title}</strong><span className="block text-soft">You&apos;re on step {active.current_step + 1}</span></span><ArrowRight />
        </Link>
      )}
      <ActiveTimers />

      <section aria-label="Your kitchen" className="grid gap-4 md:grid-cols-[3fr_2fr]">
        <div className="card p-6">
          <div className="flex items-baseline justify-between"><h2 className="text-2xl">Check these first</h2><Link href="/pantry?show=expiring" className="py-1 font-semibold text-leaf">See pantry</Link></div>
          {urgent.length ? (
            <ul className="mt-3 divide-y divide-line">
              {urgent.slice(0, 4).map((p) => <li key={p.id} className="flex justify-between gap-3 py-2.5"><span>{p.name}</span><span className={freshness(p.expires_on, today) === "expired" ? "font-semibold text-clay" : "text-honey-ink"}>{expiryLabel(p.expires_on, today)}</span></li>)}
            </ul>
          ) : <p className="mt-3 text-soft">{stocked ? "Nothing is about to expire." : "Add expiration dates to your ingredients and I'll warn you before they go off."}</p>}
          <ExpiryReminder names={urgent.map((p) => p.name)} today={today} />
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-1">
          <Link href="/pantry" className="card flex flex-col justify-center p-6 hover:shadow-lift"><strong className="font-display text-4xl font-normal">{stocked}</strong><span className="text-soft">ingredients in {new Set(pantry.filter((p) => p.quantity > 0).map((p) => p.category)).size} categories</span></Link>
          <Link href="/shopping" className="card flex flex-col justify-center p-6 hover:shadow-lift"><strong className="flex items-center gap-2 font-display text-4xl font-normal">{toBuy}<ShoppingBasket size={24} className="text-soft" /></strong><span className="text-soft">to buy on your shopping list</span></Link>
        </div>
      </section>

      {([["Recommended for you", recommended, "/discover"], ["Recently viewed", viewed, "/favorites?tab=viewed"], ["Favorites", favorites, "/favorites"]] as const).map(([title, cards, href]) => cards.length > 0 && (
        <section key={title}>
          <div className="mb-4 flex items-baseline justify-between"><h2 className="text-2xl">{title}</h2><Link href={href} className="py-1 font-semibold text-leaf">See all</Link></div>
          <CardGrid>{cards.map((c) => <RecipeCard key={c.id ?? c.slug} card={c} />)}</CardGrid>
        </section>
      ))}
    </div>
    </>
  );
}

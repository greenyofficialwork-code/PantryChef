import { AppNav } from "@/components/app-nav";
import { TimerDock } from "@/components/timer-card";
import { TimerInit } from "@/lib/timers/store";
import { CatalogInit } from "@/components/catalog-init";
import { LanguageSync } from "@/components/i18n";
import { getProfile } from "@/lib/data/queries";
import { isAdmin, loadIngredients } from "@/lib/data/world";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [profile, items, admin] = await Promise.all([getProfile(), loadIngredients(), isAdmin()]);
  return (
    <div className="mx-auto lg:flex lg:max-w-7xl">
      <TimerInit userId={user.id} />
      <CatalogInit items={items} />
      <LanguageSync saved={profile.language} />
      <AppNav admin={admin} />
      <main className="min-w-0 flex-1 px-4 pb-40 pt-4 sm:px-6 lg:px-8 lg:pb-24 lg:pt-10">{children}</main>
      <TimerDock />
    </div>
  );
}

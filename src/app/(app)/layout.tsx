import { AppNav } from "@/components/app-nav";
import { TimerDock } from "@/components/timer-card";
import { TimerInit } from "@/lib/timers/store";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="mx-auto lg:flex lg:max-w-7xl">
      <TimerInit userId={user.id} />
      <AppNav />
      <main className="min-w-0 flex-1 px-4 pb-40 pt-4 sm:px-6 lg:px-8 lg:pb-24 lg:pt-10">{children}</main>
      <TimerDock />
    </div>
  );
}

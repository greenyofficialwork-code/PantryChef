import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SUPABASE_KEY, SUPABASE_URL, isSupabaseConfigured } from "../env";
import { todayIn } from "../domain/expiry";

/** A Supabase client acting as the signed-in user. Row Level Security applies to everything it does. */
export const supabaseServer = cache(async () => {
  if (!isSupabaseConfigured) redirect("/setup");
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components can't write cookies; proxy.ts refreshes the session instead.
        }
      },
    },
  });
});

export interface SessionUser {
  id: string;
  email: string;
}

/** Verified user (the token's signature is checked), or null. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const { data } = await (await supabaseServer()).auth.getClaims();
  return data?.claims.sub ? { id: data.claims.sub, email: String(data.claims.email ?? "") } : null;
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

/** Today's date where the user is. The browser reports its time zone in a cookie. */
export const getToday = cache(async () => {
  const tz = (await cookies()).get("tz")?.value;
  return todayIn(tz ? decodeURIComponent(tz) : "UTC");
});

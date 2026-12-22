import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { supabaseServer } from "@/lib/supabase/server";

/** Landing point for email links: confirmation and password recovery. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const db = await supabaseServer();
  const code = q.get("code");
  const tokenHash = q.get("token_hash");
  const { error } = code
    ? await db.auth.exchangeCodeForSession(code)
    : tokenHash
      ? await db.auth.verifyOtp({ token_hash: tokenHash, type: (q.get("type") ?? "email") as EmailOtpType })
      : { error: new Error("missing code") };
  return NextResponse.redirect(new URL(error ? "/login?error=link" : safeNext(q.get("next")), process.env.NEXT_PUBLIC_SITE_URL || req.url));
}

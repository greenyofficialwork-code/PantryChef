"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Tells the server the user's time zone (for expiry dates) and registers the service worker. */
export function ClientSetup() {
  const router = useRouter();
  useEffect(() => {
    const tz = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (!document.cookie.split("; ").includes(`tz=${tz}`)) {
      document.cookie = `tz=${tz}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    }
    if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, [router]);
  return null;
}

"use client";
import { useT } from "./i18n";
import { useEffect } from "react";

/** Once a day, when notifications are allowed, remind about food that needs using. Runs when the app is opened. */
export function ExpiryReminder({ names, today }: { names: string[]; today: string }) {
  const t = useT();
  const list = names.slice(0, 3).join(", ");
  useEffect(() => {
    if (!list || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const key = "pantrychef:reminded";
    if (localStorage.getItem(key) === today) return;
    localStorage.setItem(key, today);
    navigator.serviceWorker?.getRegistration().then((r) => r?.showNotification(t("Check your pantry"), { body: t("Expiring or expired: {names}", { names: list }), icon: "/icons/icon-192.png", tag: "expiry", data: { url: "/pantry?show=expiring" } })).catch(() => {});
  }, [list, today, t]);
  return null;
}

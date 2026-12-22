"use client";
import { useT } from "@/components/i18n";
import Link from "next/link";
import { buttonClass } from "@/components/button-class";

export default function NotFound() {
  const t = useT();
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div><h1 className="text-3xl">{t("Nothing on this shelf")}</h1><p className="mt-2 text-soft">{t("That page doesn't exist, or it isn't yours to see.")}</p><Link href="/" className={buttonClass("primary", "md", "mt-6")}>{t("Back to the kitchen")}</Link></div>
    </div>
  );
}

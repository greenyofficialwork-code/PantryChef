"use client";
import { useT } from "@/components/i18n";
import { Button } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useT();
  return (
    <div className="grid min-h-[60dvh] place-items-center p-6 text-center">
      <div>
        <h1 className="text-3xl">{t("This page didn't load")}</h1>
        <p className="mt-2 text-soft">{t("Your data is safe. Check your connection and try again.")}</p>
        <Button className="mt-6" onClick={reset}>{t("Try again")}</Button>
      </div>
    </div>
  );
}

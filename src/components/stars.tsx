"use client";
import { useT } from "@/components/i18n";
import { Star } from "lucide-react";

export function Stars({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const t = useT();
  return (
    <div role="group" aria-label={t("Rating")} className="-ms-2 flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-label={n === 1 ? t("1 star") : t("{n} stars", { n })} aria-pressed={(value ?? 0) >= n} onClick={() => onChange(value === n ? null : n)} className="grid size-11 place-items-center rounded-full text-[#c08a1e] hover:bg-sand/60">
          <Star size={26} fill={(value ?? 0) >= n ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
}

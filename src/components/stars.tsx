"use client";
import { Star } from "lucide-react";

export function Stars({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div role="group" aria-label="Rating" className="-ml-2 flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={(value ?? 0) >= n} onClick={() => onChange(value === n ? null : n)} className="grid size-11 place-items-center rounded-full text-[#c08a1e] hover:bg-sand/60">
          <Star size={26} fill={(value ?? 0) >= n ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
}

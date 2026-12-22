"use client";
import { useT } from "@/components/i18n";
import { Camera } from "lucide-react";
import { useState } from "react";
import { addPantryItems } from "@/app/actions/pantry";
import { CATEGORIES, resolveIngredient, type Category } from "@/lib/domain/catalog";
import { addDays } from "@/lib/domain/expiry";
import { UNIT_KEYS, UNITS, type Unit } from "@/lib/domain/units";
import { postJson, shrinkImage, toDataUrl } from "@/lib/upload";
import { Photo } from "./photo";
import { useToast } from "./toast";
import { Button, cx, Sheet, Spinner } from "./ui";

interface Detection { name: string; category: Category; quantity: number; unit: Unit; confidence: number }
type Row = Detection & { id: number; keep: boolean; amount: string };
/** Below this, the ingredient starts unticked: the user has to say yes. */
const SURE = 0.75;

export function PantryScan({ aiReady, today, onClose, onManual }: { aiReady: boolean; today: string; onClose: () => void; onManual: () => void }) {
  const t = useT();
  const toast = useToast();
  const [preview, setPreview] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const scan = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setRows(null);
    setBusy(true);
    try {
      const image = await toDataUrl(await shrinkImage(file));
      setPreview(image);
      const { detections } = await postJson<{ detections: Detection[] }>("/api/pantry/scan", { image });
      setRows(detections.map((d, id) => ({ ...d, id, keep: d.confidence >= SURE, amount: String(d.quantity) })));
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo couldn't be scanned.");
    }
    setBusy(false);
  };
  const patch = (id: number, p: Partial<Row>) => setRows((all) => all!.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const chosen = rows?.filter((r) => r.keep && r.name.trim()) ?? [];

  const save = async () => {
    setBusy(true);
    const r = await addPantryItems(chosen.map((c) => {
      const days = resolveIngredient(c.name)?.shelfDays;
      return { name: c.name, category: resolveIngredient(c.name)?.category ?? c.category, quantity: Number(c.amount) || 1, unit: c.unit, expires_on: days ? addDays(today, days) : null, notes: "" };
    }));
    setBusy(false);
    if (!r.ok) return toast(r.error, "error");
    toast(`${r.data.added + r.data.merged} ingredient${r.data.added + r.data.merged === 1 ? "" : "s"} saved.${r.data.skipped.length ? ` Not added because the units don't match: ${r.data.skipped.map((s) => s.name).join(", ")}.` : ""}`, r.data.skipped.length ? "error" : "ok");
    onClose();
  };

  return (
    <Sheet title={t("Scan a photo")} onClose={onClose}>
      {!aiReady ? (
        <div className="space-y-4"><p className="text-soft">{t("Photo recognition needs the AI connection, which isn't set up yet. You can still add ingredients by hand.")}</p><Button onClick={onManual}>{t("Add by hand")}</Button></div>
      ) : (
        <div className="space-y-4">
          {preview && <Photo src={preview} alt={t("Your photo")} className="max-h-56 w-full rounded-2xl object-cover" />}
          {busy && !rows && <p role="status" className="flex items-center justify-center gap-3 py-4"><Spinner />{t("Looking for ingredients…")}</p>}
          {error && <p role="alert" className="rounded-xl bg-blush px-4 py-3">{t(error)}</p>}
          {rows?.length === 0 && <p className="text-soft">{t("I couldn't spot any ingredients. Try a brighter photo with labels facing the camera.")}</p>}
          {rows && rows.length > 0 && (
            <>
              <p className="text-soft">{t("Check the list before saving. I've left the ones I'm unsure about unticked. Expiration dates are typical estimates you can edit later.")}</p>
              <ul className="divide-y divide-line">
                {rows.map((r) => (
                  <li key={r.id} className="py-3">
                    <div className="flex items-center gap-3">
                      <input type="checkbox" className="size-5 shrink-0 accent-leaf" checked={r.keep} onChange={(e) => patch(r.id, { keep: e.target.checked })} aria-label={t("Add {name}", { name: r.name })} />
                      <input className="field min-w-0 flex-1" value={r.name} maxLength={80} aria-label={t("Ingredient name")} onChange={(e) => patch(r.id, { name: e.target.value })} />
                      <input className="field w-20" type="number" min={0} step="any" inputMode="decimal" value={r.amount} aria-label={t("Amount of {name}", { name: r.name })} onChange={(e) => patch(r.id, { amount: e.target.value })} />
                      <select className="field w-20 px-2" value={r.unit} aria-label={t("Unit for {name}", { name: r.name })} onChange={(e) => patch(r.id, { unit: e.target.value as Unit })}>{UNIT_KEYS.map((u) => <option key={u} value={u}>{UNITS[u].label}</option>)}</select>
                    </div>
                    <p className={cx("mt-1 ps-8 text-sm", r.confidence >= SURE ? "text-soft" : "font-medium text-clay")}>{CATEGORIES[r.category]}, {r.confidence >= SURE ? t("looks right") : t("not sure, please check")} ({Math.round(r.confidence * 100)}%)</p>
                  </li>
                ))}
              </ul>
              <Button size="lg" className="w-full" busy={busy} disabled={!chosen.length} onClick={save}>{t("Add {n} to pantry", { n: chosen.length })}</Button>
            </>
          )}
          {!busy && (
            <label className={cx("flex cursor-pointer items-center justify-center gap-2 rounded-2xl font-semibold focus-within:outline-2 focus-within:outline-leaf", rows ? "min-h-12 text-leaf" : "min-h-40 flex-col border-2 border-dashed border-line px-6 text-center hover:border-soft")}>
              <Camera size={rows ? 18 : 30} />{rows || error ? t("Try another photo") : t("Take or choose a photo")}
              {!rows && <span className="font-normal text-soft">{t("Groceries, your fridge or a pantry shelf. The photo is sent to the AI to read, then discarded.")}</span>}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { void scan(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          )}
        </div>
      )}
    </Sheet>
  );
}

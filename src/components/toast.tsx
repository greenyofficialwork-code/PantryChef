"use client";
import { useT } from "./i18n";
import { createContext, use, useCallback, useRef, useState } from "react";

type Tone = "ok" | "error";
const Ctx = createContext<(message: string, tone?: Tone) => void>(() => {});
export const useToast = () => use(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  /** Messages from the server arrive in English. */
  const t = useT();
  const [toast, setToast] = useState<{ id: number; message: string; tone: Tone } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((message: string, tone: Tone = "ok") => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone });
    timer.current = setTimeout(() => setToast(null), tone === "error" ? 7000 : 3500);
  }, []);
  return (
    <Ctx value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-60 flex justify-center p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        {toast && (
          <div key={toast.id} role={toast.tone === "error" ? "alert" : "status"} className={`rise pointer-events-auto max-w-md rounded-2xl px-5 py-3 text-[15px] shadow-lift ${toast.tone === "error" ? "bg-clay text-white" : "bg-ink text-card"}`}>
            {t(toast.message)}
          </div>
        )}
      </div>
    </Ctx>
  );
}

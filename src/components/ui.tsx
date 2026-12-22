"use client";
import { useT } from "@/components/i18n";
import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { buttonClass, cx, type VARIANTS } from "./button-class";

export { cx, buttonClass };

export function Button({ variant, size, busy, className, children, disabled, type = "button", ...props }: React.ComponentProps<"button"> & { variant?: keyof typeof VARIANTS; size?: "sm" | "md" | "lg"; busy?: boolean }) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={buttonClass(variant, size, className)} {...props}>
      {busy && <Spinner />}
      {children}
    </button>
  );
}
export function IconButton({ label, className, children, ...props }: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx("inline-grid size-11 shrink-0 place-items-center rounded-full text-soft transition-colors hover:bg-sand/70 hover:text-ink disabled:opacity-40", className)} {...props}>
      {children}
    </button>
  );
}
export const Spinner = ({ className = "size-4" }: { className?: string }) => <span aria-hidden className={cx("inline-block animate-spin rounded-full border-2 border-current border-r-transparent", className)} />;

export function Chip({ active, className, ...props }: React.ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button" aria-pressed={!!active}
      className={cx("inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors", active ? "border-leaf bg-leaf text-white" : "border-line bg-card text-soft hover:border-soft hover:text-ink", className)}
      {...props}
    />
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-soft">{hint}</span>}
    </label>
  );
}

/** Bottom sheet on phones, centred dialog on larger screens. Mount it to open it. */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cx("mb-0 max-h-[92dvh] w-full max-w-none rounded-t-3xl bg-card p-0 text-ink shadow-lift sm:mb-auto sm:rounded-3xl", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex items-center justify-between gap-4 px-6 pb-2 pt-5">
          <h2 id={id} className="text-2xl">{title}</h2>
          <IconButton label={t("Close")} onClick={onClose} className="-me-2"><X size={20} /></IconButton>
        </header>
        <div className="overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">{children}</div>
      </div>
    </dialog>
  );
}

export function Empty({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-(--radius-card) border border-dashed border-line px-6 py-12 text-center">
      <h3 className="text-xl">{title}</h3>
      {children && <p className="mx-auto mt-2 max-w-sm text-soft">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
export const PageHeader = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-3xl sm:text-4xl">{title}</h1>
    <div className="flex flex-wrap gap-2">{children}</div>
  </header>
);

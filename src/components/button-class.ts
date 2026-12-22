export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const VARIANTS = {
  primary: "bg-leaf text-white hover:bg-leaf-deep",
  secondary: "bg-sage text-leaf-deep hover:bg-[#d2dcc5]",
  outline: "border border-line bg-card text-ink hover:border-soft",
  ghost: "text-soft hover:bg-sand/60 hover:text-ink",
  danger: "bg-clay text-white hover:bg-[#8c4226]",
};
export function buttonClass(variant: keyof typeof VARIANTS = "primary", size: "sm" | "md" | "lg" = "md", extra = "") {
  const sizes = { sm: "min-h-10 px-3.5 text-sm gap-1.5", md: "min-h-11 px-5 text-[15px] gap-2", lg: "min-h-14 px-7 text-lg gap-2.5" };
  return cx("inline-flex items-center justify-center rounded-full font-semibold transition-colors disabled:opacity-55 [&_svg]:shrink-0", sizes[size], VARIANTS[variant], extra);
}

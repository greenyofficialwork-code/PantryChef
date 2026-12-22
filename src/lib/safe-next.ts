/** Only ever redirect within this site: "/recipes" is fine, "//evil.example" and "https://…" are not. */
export const safeNext = (next: unknown): string => {
  if (typeof next !== "string" || !/^\/(?![/\\])/.test(next) || /[\\\n\r\t]/.test(next)) return "/";
  return next;
};

/** Keys are the English text itself, so a missing translation still reads as proper English. */
export type Messages = Record<string, string>;
export type Vars = Record<string, string | number | null | undefined>;
export type T = (text: string, vars?: Vars) => string;

export const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k] ?? "") : all)) : text);
export const makeT = (messages: Messages): T => (text, vars) => fill(messages[text] ?? text, vars);

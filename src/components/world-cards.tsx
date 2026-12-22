import Link from "next/link";
import type { Cookbook } from "@/lib/data/types";
import type { T } from "@/lib/i18n/translate";
import { BookArt } from "./book-art";

export const BookCard = ({ book, t }: { book: Cookbook & { recipes: number }; t: T }) => (
  <Link href={`/cookbooks/${book.slug}`} className="card flex gap-5 p-5 hover:shadow-lift">
    <BookArt seed={book.slug} className="h-32 w-24 shrink-0" />
    <span className="min-w-0"><strong className="block font-display text-xl font-normal">{book.title}</strong><span className="mt-1 line-clamp-3 text-[15px] text-soft">{book.description}</span><span className="mt-2 block text-sm text-soft">{t("{n} recipes", { n: book.recipes })}</span></span>
  </Link>
);

"use client";
import { extendCatalog, type CatalogItem } from "@/lib/domain/catalog";

/** Teaches this browser about ingredients administrators added, before anything below it renders. */
export function CatalogInit({ items }: { items: CatalogItem[] }) {
  if (items.length) extendCatalog(items);
  return null;
}

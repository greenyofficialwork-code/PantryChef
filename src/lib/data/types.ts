import type { Category } from "../domain/catalog";
import type { Kind } from "../domain/library";
import type { MeasureSystem } from "../domain/measure";
import type { RecipeTranslation } from "../domain/translation";
import type { RecipeData } from "../domain/recipe";
import type { RecipeMatch } from "../domain/matching";

export interface Profile {
  id: string;
  display_name: string;
  avatar_path: string | null;
  language: string;
  country: string | null;
  region: string | null;
  units: MeasureSystem;
  equipment: string[];
  skill_level: "beginner" | "intermediate" | "advanced";
  dietary: string[];
  allergies: string[];
  cuisines: string[];
  tutorials_seen: string[];
}
export interface PantryItem {
  id: string;
  name: string;
  item_key: string;
  category: Category;
  quantity: number;
  unit: string;
  expires_on: string | null;
  notes: string;
  photo_path: string | null;
  use_count: number;
  created_at: string;
}
export interface RecipeRow {
  id: string;
  source: "ai" | "cookbook";
  cookbook_slug: string | null;
  title: string;
  data: RecipeData;
  image_path: string | null;
  is_favorite: boolean;
  rating: number | null;
  notes: string;
  last_viewed_at: string | null;
  created_at: string;
  translations: Record<string, RecipeTranslation>;
}
export interface ShoppingItem {
  id: string;
  name: string;
  item_key: string;
  category: Category;
  quantity: number | null;
  unit: string | null;
  recipe_title: string | null;
  purchased_at: string | null;
}
export interface CookingSession {
  id: string;
  recipe_id: string | null;
  recipe_title: string;
  servings: number;
  current_step: number;
  status: "active" | "completed" | "abandoned";
  started_at: string;
  completed_at: string | null;
}
export interface Collection {
  id: string;
  name: string;
  recipeIds: string[];
}
/** Everything a recipe card needs. `href` is null for cookbook recipes the user hasn't opened yet. */
export interface RecipeCardData {
  id: string | null;
  slug: string | null;
  data: RecipeData;
  match: RecipeMatch;
  imageUrl: string | null;
  isFavorite: boolean;
  source: "ai" | "cookbook";
  /** Ingredients this user's allergies or diet rule out, including optional ones. */
  conflicts: string[];
  kind?: Kind;
}
export interface LibraryRow {
  id: string;
  slug: string;
  title: string;
  local_title: string | null;
  country_code: string | null;
  country_region: string | null;
  cuisine: string;
  kind: Kind;
  status: "draft" | "published" | "archived";
  data: RecipeData;
  culture: string;
  techniques: string[];
  contributor_name: string | null;
  image_path: string | null;
  image_credit: string | null;
  verified_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}
export interface LibrarySource { title: string; url: string | null; license: string; role: "evidence" | "content" }
export interface Country { code: string; name: string; region_code: string; recipes: number; verified: number }
export interface Cookbook { slug: string; title: string; description: string; background: string; country_code: string | null; region_code: string | null }
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

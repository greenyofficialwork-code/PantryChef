import type { Category } from "../domain/catalog";
import type { RecipeData } from "../domain/recipe";
import type { RecipeMatch } from "../domain/matching";

export interface Profile {
  id: string;
  display_name: string;
  avatar_path: string | null;
  language: "en" | "fil" | "taglish";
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
}
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

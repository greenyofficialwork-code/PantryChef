/** Public configuration. Referenced statically so Next can inline it in the browser bundle. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
export const LIBRARY_BUCKET = "library-media";
export const MEDIA_BUCKET = "user-media";

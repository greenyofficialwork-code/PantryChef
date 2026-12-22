"use client";
import { LIBRARY_BUCKET, MEDIA_BUCKET } from "./env";
import { supabaseBrowser } from "./supabase/client";

/** Re-encodes a photo as a smaller JPEG. This also strips location and other metadata. */
export async function shrinkImage(file: File, max = 1600): Promise<Blob> {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) throw new Error("Please choose an image.");
  if (file.size > 30_000_000) throw new Error("That photo is too large. Try one under 30 MB.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This browser can't open that photo. Try a JPEG or PNG.");
  }
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("That photo couldn't be read."))), "image/jpeg", 0.85));
}

export const toDataUrl = (blob: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => no(new Error("That photo couldn't be read."));
    r.readAsDataURL(blob);
  });

/** Uploads into the user's private folder and returns the storage path. */
export async function uploadPhoto(file: File, userId: string, folder: "pantry" | "avatar" | "submission"): Promise<string> {
  const blob = await shrinkImage(file, folder === "avatar" ? 512 : 1000);
  const path = `${userId}/${folder}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabaseBrowser().storage.from(MEDIA_BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw new Error("The photo didn't upload. Please try again.");
  return path;
}

/** POST JSON to our API and return the result, or throw an Error with a message fit to show. */
export async function postJson<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}), signal }).catch((e) => {
    if (signal?.aborted) throw e;
    throw new Error("You seem to be offline. Check your connection and try again.");
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

/** For administrators: a picture everyone can see. */
export async function uploadLibraryImage(file: File): Promise<string> {
  const path = `recipes/${crypto.randomUUID()}.jpg`;
  const { error } = await supabaseBrowser().storage.from(LIBRARY_BUCKET).upload(path, await shrinkImage(file), { contentType: "image/jpeg" });
  if (error) throw new Error("The photo didn't upload. Please try again.");
  return path;
}

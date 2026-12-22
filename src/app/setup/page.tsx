import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata = { title: "Set up" };
export const dynamic = "force-dynamic";
export default function Setup() {
  if (isSupabaseConfigured) redirect("/");
  return (
    <div className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-4xl">Connect your database</h1>
      <p className="mt-3 text-soft">PantryChef needs a Supabase project for accounts and storage. Until it&apos;s connected, there&apos;s nothing to sign in to.</p>
      <ol className="mt-8 list-decimal space-y-4 ps-5">
        <li>Create a project at supabase.com and run the SQL in <code>supabase/migrations</code>.</li>
        <li>Copy <code>.env.example</code> to <code>.env.local</code> and fill in <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>.</li>
        <li>Add <code>OPENAI_API_KEY</code> to turn on the AI features.</li>
        <li>Restart the app. The README has the full steps.</li>
      </ol>
    </div>
  );
}

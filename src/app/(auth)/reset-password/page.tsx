import { AuthForm } from "@/components/auth-form";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Choose a new password" };
export default async function Page() {
  await requireUser();
  return <AuthForm mode="reset" />;
}

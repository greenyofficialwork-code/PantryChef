import { ProfileView } from "@/components/profile-view";
import { getProfile, signPaths } from "@/lib/data/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Profile" };
export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [user, profile, { welcome }] = await Promise.all([requireUser(), getProfile(), searchParams]);
  const urls = await signPaths([profile.avatar_path]);
  return <ProfileView profile={profile} email={user.email} avatarUrl={(profile.avatar_path && urls.get(profile.avatar_path)) || null} welcome={welcome === "1"} />;
}

import { AssistantView } from "@/components/assistant-view";
import { isAiConfigured } from "@/lib/ai";
import { getChat, getProfile } from "@/lib/data/queries";

export const metadata = { title: "Ask PantryChef" };
export default async function Page() {
  const [history, profile] = await Promise.all([getChat(), getProfile()]);
  return <AssistantView history={history} aiReady={isAiConfigured()} language={profile.language} />;
}

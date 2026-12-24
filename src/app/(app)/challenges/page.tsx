import { requirePageContext, getChallengesPageData } from "@/lib/queries";
import { ChallengesClient } from "@/components/challenges/challenges-client";

export const dynamic = "force-dynamic";

export default async function ChallengesPage() {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  const data = await getChallengesPageData(ctx.user.id);

  return (
    <ChallengesClient
      profile={ctx.profile}
      activeChallenges={data.active}
      pastChallenges={data.past}
      personalGoal={data.personalGoal}
      recentLogs={data.recentLogs}
    />
  );
}

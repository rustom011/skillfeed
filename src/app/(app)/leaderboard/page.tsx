import { requirePageContext, getLeaderboardData } from "@/lib/queries";
import { LeaderboardClient } from "@/components/leaderboard/leaderboard-client";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  const { members, followingIds } = await getLeaderboardData(ctx.user.id);

  return (
    <LeaderboardClient
      viewerId={ctx.user.id}
      members={members}
      initialFollowingIds={followingIds}
    />
  );
}

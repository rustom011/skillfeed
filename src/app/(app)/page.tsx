import {
  requirePageContext,
  getFeedPosts,
  getPersonalGoalForUser,
  getRightSidebarData,
  getTodayActivityCount,
} from "@/lib/queries";
import { LeftSidebar } from "@/components/layout/left-sidebar";
import { RightSidebar } from "@/components/layout/right-sidebar";
import { FeedClient } from "@/components/feed/feed-client";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; tag?: string }>;
}) {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  const params = await searchParams;
  const activeTab = params.tab === "following" ? "following" : "all";
  const activeTag = (params.tag ?? "").replace(/^#+/, "").trim();

  const [posts, personalGoal, rightData, todayCount] = await Promise.all([
    getFeedPosts({
      viewerId: ctx.user.id,
      tab: activeTab,
      tag: activeTag || undefined,
    }),
    getPersonalGoalForUser(ctx.user.id),
    getRightSidebarData(ctx.user.id),
    getTodayActivityCount(ctx.user.id),
  ]);

  return (
    <div className="flex items-start gap-5">
      <LeftSidebar profile={ctx.profile} personalGoal={personalGoal} />
      <div className="flex-1 min-w-0">
        <FeedClient
          profile={ctx.profile}
          initialPosts={posts}
          activeTab={activeTab}
          activeTag={activeTag}
          hasActivityToday={todayCount > 0}
        />
      </div>
      <RightSidebar
        todayPotd={rightData.todayPotd}
        activeChallenges={rightData.activeChallenges}
        miniLeaderboard={rightData.miniLeaderboard}
        latestPdfs={rightData.latestPdfs}
      />
    </div>
  );
}

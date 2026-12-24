import { redirect } from "next/navigation";
import {
  getAdminDashboardData,
  requirePageContext,
} from "@/lib/queries";
import { AdminClient } from "@/components/admin/admin-client";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  // Strict server-side Admin guard
  if (ctx.profile.role !== "admin") {
    redirect("/");
  }

  const params = await searchParams;
  const tabParam = params.tab;
  const initialTab =
    tabParam === "potd" ||
    tabParam === "challenges" ||
    tabParam === "moderation"
      ? tabParam
      : "activity";

  const data = await getAdminDashboardData(ctx.user.id);

  return (
    <AdminClient
      initialTab={initialTab}
      todayStr={data.todayStr}
      memberActivities={data.memberActivities}
      initialPotds={data.potds}
      initialChallenges={data.challenges}
      initialPosts={data.recentPosts}
      initialPdfs={data.recentPdfs}
    />
  );
}

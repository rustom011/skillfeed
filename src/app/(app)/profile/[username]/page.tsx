import { notFound } from "next/navigation";
import { requirePageContext, getProfilePageData } from "@/lib/queries";
import { ProfileClient } from "@/components/profile/profile-client";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  const { username } = await params;
  const data = await getProfilePageData(decodeURIComponent(username), ctx.user.id);
  if (!data) notFound();

  return (
    <ProfileClient
      viewer={ctx.profile}
      initialProfile={data.profile}
      isOwner={data.isOwner}
      initialIsFollowing={data.isFollowing}
      initialPosts={data.posts}
      initialPdfs={data.pdfs}
      savedPosts={data.savedPosts}
      savedPdfs={data.savedPdfs}
      activities={data.activities}
      badges={data.badges}
      followers={data.followers}
      following={data.following}
      viewerFollowingIds={data.viewerFollowingIds}
      personalGoal={data.personalGoal}
    />
  );
}

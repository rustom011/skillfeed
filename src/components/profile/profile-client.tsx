"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  Flame,
  Zap,
  Trophy,
  HelpCircle,
  Pencil,
  UserPlus,
  UserCheck,
  Code2,
  Bookmark,
  FileText,
  Newspaper,
} from "lucide-react";

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function LinkedinIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}
import { Avatar } from "@/components/ui/avatar";
import { AdminBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ActivityHeatmap } from "@/components/profile/activity-heatmap";
import { BadgesGrid } from "@/components/profile/badges-grid";
import { EditProfileModal } from "@/components/profile/edit-profile-modal";
import { FollowListModal } from "@/components/profile/follow-list-modal";
import { PersonalGoalCard } from "@/components/profile/personal-goal-card";
import { PostCard } from "@/components/feed/post-card";
import { PdfsClient } from "@/components/pdfs/pdfs-client";
import { toggleFollowAction } from "@/actions/social";
import { useToast } from "@/components/providers/toast-provider";
import { cn, safeUrl } from "@/lib/utils";
import type {
  DailyActivity,
  PdfWithAuthor,
  PersonalGoal,
  PostWithAuthor,
  Profile,
  ProfileSummary,
  UserBadge,
} from "@/types/database";

export function ProfileClient({
  viewer,
  initialProfile,
  isOwner,
  initialIsFollowing,
  initialPosts,
  initialPdfs,
  savedPosts,
  savedPdfs,
  activities,
  badges,
  followers,
  following,
  viewerFollowingIds,
  personalGoal,
}: {
  viewer: Profile;
  initialProfile: Profile;
  isOwner: boolean;
  initialIsFollowing: boolean;
  initialPosts: PostWithAuthor[];
  initialPdfs: PdfWithAuthor[];
  savedPosts: PostWithAuthor[];
  savedPdfs: PdfWithAuthor[];
  activities: DailyActivity[];
  badges: UserBadge[];
  followers: ProfileSummary[];
  following: ProfileSummary[];
  viewerFollowingIds: string[];
  personalGoal: PersonalGoal | null;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [followerCount, setFollowerCount] = useState(followers.length);
  const [followLoading, setFollowLoading] = useState(false);

  const [posts, setPosts] = useState<PostWithAuthor[]>(initialPosts);
  const [tab, setTab] = useState<"posts" | "pdfs" | "saved">("posts");
  const [editOpen, setEditOpen] = useState(false);
  const [followModal, setFollowModal] = useState<"followers" | "following" | null>(
    null
  );

  const handleFollowToggle = async () => {
    setFollowLoading(true);
    try {
      const res = await toggleFollowAction(profile.id);
      if (!res.success || !res.data) {
        toast({ title: res.error ?? "Failed to update follow.", variant: "error" });
        return;
      }
      setIsFollowing(res.data.following);
      setFollowerCount((c) => (res.data?.following ? c + 1 : Math.max(0, c - 1)));
      router.refresh();
    } finally {
      setFollowLoading(false);
    }
  };

  const github = safeUrl(profile.github_url);
  const leetcode = safeUrl(profile.leetcode_url);
  const linkedin = safeUrl(profile.linkedin_url);

  const stats = [
    {
      label: "Active Days",
      value: profile.total_active_days,
      icon: CalendarCheck,
      color: "text-success",
    },
    {
      label: "Current Streak",
      value: `${profile.current_streak}d`,
      icon: Flame,
      color: "text-streak",
    },
    {
      label: "Longest Streak",
      value: `${profile.longest_streak}d`,
      icon: Zap,
      color: "text-amber-500",
    },
    {
      label: "Reward Points",
      value: profile.reward_points,
      icon: Trophy,
      color: "text-primary",
    },
    {
      label: "Questions Solved",
      value: profile.total_questions_solved,
      icon: HelpCircle,
      color: "text-indigo-500",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header Card */}
      <div className="sf-card overflow-hidden">
        <div className="h-28 sm:h-36 bg-gradient-to-r from-[#0a66c2] via-[#1b75d0] to-[#38bdf8] dark:from-[#163457] dark:via-[#1e4e82] dark:to-[#1d4ed8]" />
        <div className="px-5 sm:px-6 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4 -mt-12 sm:-mt-14">
            <Avatar
              src={profile.avatar_url}
              name={profile.full_name}
              size="xl"
              className="ring-4 ring-surface h-24 w-24 sm:h-28 sm:w-28 text-3xl"
            />
            <div className="pt-2">
              {isOwner ? (
                <Button variant="outline" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-4 w-4" />
                  Edit Profile
                </Button>
              ) : (
                <Button
                  variant={isFollowing ? "secondary" : "primary"}
                  loading={followLoading}
                  onClick={handleFollowToggle}
                >
                  {isFollowing ? (
                    <>
                      <UserCheck className="h-4 w-4" />
                      Following
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      Follow
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-text">
                {profile.full_name}
              </h1>
              {profile.role === "admin" && <AdminBadge />}
            </div>
            <p className="text-sm text-text-muted">@{profile.username}</p>

            {profile.bio && (
              <p className="text-sm text-text-secondary max-w-2xl leading-relaxed pt-1">
                {profile.bio}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2 text-sm">
              <button
                type="button"
                onClick={() => setFollowModal("followers")}
                className="hover:underline cursor-pointer"
              >
                <strong className="text-text tabular-nums">{followerCount}</strong>{" "}
                <span className="text-text-secondary">Followers</span>
              </button>
              <button
                type="button"
                onClick={() => setFollowModal("following")}
                className="hover:underline cursor-pointer"
              >
                <strong className="text-text tabular-nums">{following.length}</strong>{" "}
                <span className="text-text-secondary">Following</span>
              </button>
            </div>

            {(github || leetcode || linkedin) && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {github && (
                  <a
                    href={github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-text-secondary hover:text-text hover:border-primary/40 transition-colors"
                  >
                    <GithubIcon className="h-3.5 w-3.5" />
                    GitHub
                  </a>
                )}
                {leetcode && (
                  <a
                    href={leetcode}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-text-secondary hover:text-text hover:border-primary/40 transition-colors"
                  >
                    <Code2 className="h-3.5 w-3.5 text-amber-500" />
                    LeetCode
                  </a>
                )}
                {linkedin && (
                  <a
                    href={linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-text-secondary hover:text-text hover:border-primary/40 transition-colors"
                  >
                    <LinkedinIcon className="h-3.5 w-3.5 text-primary" />
                    LinkedIn
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Key Accountability Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="sf-card p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                <Icon className={cn("h-4 w-4", stat.color)} />
                <span>{stat.label}</span>
              </div>
              <p className="text-2xl font-extrabold text-text tabular-nums">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Personal Goal (owner only) */}
      {isOwner && <PersonalGoalCard initialGoal={personalGoal} />}

      {/* GitHub-style Heatmap */}
      <ActivityHeatmap activities={activities} />

      {/* Badges */}
      <BadgesGrid earnedBadges={badges} />

      {/* Profile Tabs */}
      <div className="sf-card p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setTab("posts")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap",
            tab === "posts"
              ? "bg-primary-soft text-primary"
              : "text-text-secondary hover:bg-surface-hover hover:text-text"
          )}
        >
          <Newspaper className="h-4 w-4" />
          Posts ({posts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("pdfs")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap",
            tab === "pdfs"
              ? "bg-primary-soft text-primary"
              : "text-text-secondary hover:bg-surface-hover hover:text-text"
          )}
        >
          <FileText className="h-4 w-4" />
          Shared PDFs ({initialPdfs.length})
        </button>
        {isOwner && (
          <button
            type="button"
            onClick={() => setTab("saved")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap",
              tab === "saved"
                ? "bg-primary-soft text-primary"
                : "text-text-secondary hover:bg-surface-hover hover:text-text"
            )}
          >
            <Bookmark className="h-4 w-4" />
            Saved ({savedPosts.length + savedPdfs.length})
          </button>
        )}
      </div>

      {/* Tab Content */}
      {tab === "posts" && (
        <div className="space-y-4">
          {posts.length === 0 ? (
            <EmptyState
              icon={<Newspaper className="h-6 w-6" />}
              title="No posts yet"
              description={
                isOwner
                  ? "Share your first coding progress update from the main feed!"
                  : `${profile.full_name} hasn't posted any updates yet.`
              }
            />
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={viewer}
                onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
              />
            ))
          )}
        </div>
      )}

      {tab === "pdfs" && (
        <PdfsClient
          profile={viewer}
          initialPdfs={initialPdfs}
          showHeader={false}
          allowUpload={isOwner}
        />
      )}

      {tab === "saved" && isOwner && (
        <div className="space-y-5">
          {savedPosts.length === 0 && savedPdfs.length === 0 ? (
            <EmptyState
              icon={<Bookmark className="h-6 w-6" />}
              title="No saved items yet"
              description="Bookmark helpful posts and study PDFs to revisit them quickly here."
            />
          ) : (
            <>
              {savedPosts.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-text">Saved Posts</h3>
                  {savedPosts.map((post) => (
                    <PostCard key={post.id} post={post} currentUser={viewer} />
                  ))}
                </div>
              )}
              {savedPdfs.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-text">Saved PDFs</h3>
                  <PdfsClient
                    profile={viewer}
                    initialPdfs={savedPdfs}
                    showHeader={false}
                    allowUpload={false}
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}

      {isOwner && (
        <EditProfileModal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          profile={profile}
          onUpdated={(updated) => {
            setProfile(updated);
            router.refresh();
          }}
        />
      )}

      <FollowListModal
        open={followModal === "followers"}
        onClose={() => setFollowModal(null)}
        title={`Followers (${followers.length})`}
        users={followers}
        viewerId={viewer.id}
        initialFollowingIds={viewerFollowingIds}
      />

      <FollowListModal
        open={followModal === "following"}
        onClose={() => setFollowModal(null)}
        title={`Following (${following.length})`}
        users={following}
        viewerId={viewer.id}
        initialFollowingIds={viewerFollowingIds}
      />
    </div>
  );
}

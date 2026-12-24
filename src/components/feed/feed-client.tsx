"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Users, Hash, X } from "lucide-react";
import { StreakWarningBanner } from "@/components/feed/streak-warning-banner";
import { PostComposer } from "@/components/feed/post-composer";
import { PostCard } from "@/components/feed/post-card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { PostWithAuthor, Profile } from "@/types/database";

export function FeedClient({
  profile,
  initialPosts,
  activeTab,
  activeTag,
  hasActivityToday,
}: {
  profile: Profile;
  initialPosts: PostWithAuthor[];
  activeTab: "all" | "following";
  activeTag: string;
  hasActivityToday: boolean;
}) {
  const router = useRouter();
  const [posts, setPosts] = useState<PostWithAuthor[]>(initialPosts);
  const [prevKey, setPrevKey] = useState(`${activeTab}:${activeTag}`);
  const [postedTodayLocal, setPostedTodayLocal] = useState(hasActivityToday);

  // Sync local list whenever tab/tag filter triggers a new server render
  const currentKey = `${activeTab}:${activeTag}`;
  if (currentKey !== prevKey) {
    setPrevKey(currentKey);
    setPosts(initialPosts);
  }

  const navigateWith = (tab: "all" | "following", tag?: string) => {
    const params = new URLSearchParams();
    if (tab === "following") params.set("tab", "following");
    if (tag) params.set("tag", tag);
    const qs = params.toString();
    router.push(qs ? `/?${qs}` : "/");
  };

  const handlePosted = (newPost: PostWithAuthor) => {
    setPostedTodayLocal(true);
    setPosts((prev) => [newPost, ...prev]);
    router.refresh();
  };

  const handleDeleted = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    router.refresh();
  };

  return (
    <div className="space-y-4 min-w-0">
      <StreakWarningBanner
        lastActiveDate={profile.last_active_date}
        currentStreak={profile.current_streak}
        hasActivityTodayServer={postedTodayLocal}
      />

      <PostComposer profile={profile} onPosted={handlePosted} />

      {/* Tabs + active tag filter */}
      <div className="sf-card px-2 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => navigateWith("all", activeTag)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer",
              activeTab === "all"
                ? "bg-primary-soft text-primary"
                : "text-text-secondary hover:bg-surface-hover hover:text-text"
            )}
          >
            <Sparkles className="h-4 w-4" />
            All
          </button>
          <button
            type="button"
            onClick={() => navigateWith("following", activeTag)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer",
              activeTab === "following"
                ? "bg-primary-soft text-primary"
                : "text-text-secondary hover:bg-surface-hover hover:text-text"
            )}
          >
            <Users className="h-4 w-4" />
            Following
          </button>
        </div>

        {activeTag && (
          <button
            type="button"
            onClick={() => navigateWith(activeTab, "")}
            className="inline-flex items-center gap-1 rounded-full bg-primary-soft border border-primary/25 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/15 transition-colors cursor-pointer"
          >
            <Hash className="h-3 w-3" />
            {activeTag}
            <X className="h-3.5 w-3.5 ml-0.5" />
          </button>
        )}
      </div>

      {/* Feed list */}
      {posts.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title={
            activeTag
              ? `No posts tagged #${activeTag} yet`
              : activeTab === "following"
                ? "Your Following feed is quiet"
                : "Be the first to share today's progress!"
          }
          description={
            activeTag
              ? "Try clearing the hashtag filter or publish the first post with this tag."
              : activeTab === "following"
                ? "Follow friends from the leaderboard or switch to All to discover updates."
                : "Post what you studied, attach code snippets, or share a screenshot to start the streak."
          }
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={profile}
              onTagClick={(tag) => navigateWith(activeTab, tag)}
              onDeleted={handleDeleted}
            />
          ))}
        </div>
      )}
    </div>
  );
}

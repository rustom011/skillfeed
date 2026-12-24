"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Users, Newspaper, FileText } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { AdminBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PostCard } from "@/components/feed/post-card";
import { PdfsClient } from "@/components/pdfs/pdfs-client";
import { toggleFollowAction } from "@/actions/social";
import { cn } from "@/lib/utils";
import type {
  PdfWithAuthor,
  PostWithAuthor,
  Profile,
  ProfileSummary,
} from "@/types/database";

export function SearchClient({
  viewer,
  initialQuery,
  posts,
  members,
  pdfs,
  initialFollowingIds,
}: {
  viewer: Profile;
  initialQuery: string;
  posts: PostWithAuthor[];
  members: ProfileSummary[];
  pdfs: PdfWithAuthor[];
  initialFollowingIds: string[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<"all" | "posts" | "members" | "pdfs">("all");
  const [followingSet, setFollowingSet] = useState(new Set(initialFollowingIds));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  const handleFollow = async (id: string) => {
    const res = await toggleFollowAction(id);
    if (res.success && res.data) {
      setFollowingSet((prev) => {
        const next = new Set(prev);
        if (res.data?.following) next.add(id);
        else next.delete(id);
        return next;
      });
    }
  };

  const totalResults = posts.length + members.length + pdfs.length;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="sf-card p-5 space-y-4">
        <h1 className="text-xl font-extrabold text-text flex items-center gap-2">
          <Search className="h-5 w-5 text-primary" />
          Global Search
        </h1>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search posts, #hashtags, friends, or PDFs..."
            className="sf-input flex-1"
          />
          <Button type="submit">Search</Button>
        </form>

        {initialQuery && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(
              [
                { key: "all", label: `All (${totalResults})` },
                { key: "posts", label: `Posts (${posts.length})` },
                { key: "members", label: `Members (${members.length})` },
                { key: "pdfs", label: `PDFs (${pdfs.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  tab === t.key
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-surface-muted text-text-secondary border-border hover:text-text"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {!initialQuery ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="Search across SkillFeed"
          description="Find friends by name or username, posts by text or #hashtag, and shared study PDFs."
        />
      ) : totalResults === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title={`No results for "${initialQuery}"`}
          description="Try a different keyword, username, or hashtag like #DSA or #POTD."
        />
      ) : (
        <div className="space-y-6">
          {(tab === "all" || tab === "members") && members.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
                <Users className="h-4 w-4 text-primary" />
                Members ({members.length})
              </h2>
              <div className="sf-card divide-y divide-border-subtle overflow-hidden">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <Link
                      href={`/profile/${m.username}`}
                      className="flex items-center gap-3 min-w-0"
                    >
                      <Avatar src={m.avatar_url} name={m.full_name} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-text truncate">
                            {m.full_name}
                          </p>
                          {m.role === "admin" && <AdminBadge className="scale-90" />}
                        </div>
                        <p className="text-xs text-text-muted truncate">
                          @{m.username} • {m.current_streak}d streak • {m.reward_points} pts
                        </p>
                      </div>
                    </Link>
                    {m.id !== viewer.id && (
                      <Button
                        size="sm"
                        variant={followingSet.has(m.id) ? "secondary" : "outline"}
                        onClick={() => handleFollow(m.id)}
                      >
                        {followingSet.has(m.id) ? "Following" : "Follow"}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {(tab === "all" || tab === "posts") && posts.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
                <Newspaper className="h-4 w-4 text-primary" />
                Posts ({posts.length})
              </h2>
              <div className="space-y-4">
                {posts.map((post) => (
                  <PostCard key={post.id} post={post} currentUser={viewer} />
                ))}
              </div>
            </section>
          )}

          {(tab === "all" || tab === "pdfs") && pdfs.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-primary" />
                Shared PDFs ({pdfs.length})
              </h2>
              <PdfsClient
                profile={viewer}
                initialPdfs={pdfs}
                showHeader={false}
                allowUpload={false}
              />
            </section>
          )}
        </div>
      )}
    </div>
  );
}

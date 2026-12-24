"use client";

import { useState } from "react";
import { Bookmark, Newspaper, FileText } from "lucide-react";
import { PostCard } from "@/components/feed/post-card";
import { PdfsClient } from "@/components/pdfs/pdfs-client";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { PdfWithAuthor, PostWithAuthor, Profile } from "@/types/database";

export function SavedClient({
  profile,
  initialPosts,
  initialPdfs,
}: {
  profile: Profile;
  initialPosts: PostWithAuthor[];
  initialPdfs: PdfWithAuthor[];
}) {
  const [tab, setTab] = useState<"posts" | "pdfs">("posts");
  const [posts, setPosts] = useState<PostWithAuthor[]>(initialPosts);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="sf-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text flex items-center gap-2">
            <Bookmark className="h-6 w-6 text-primary" />
            Saved Items
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Your private collection of bookmarked posts and study PDFs.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => setTab("posts")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer",
              tab === "posts"
                ? "bg-surface text-primary shadow-sm"
                : "text-text-secondary hover:text-text"
            )}
          >
            <Newspaper className="h-4 w-4" />
            Posts ({posts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("pdfs")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer",
              tab === "pdfs"
                ? "bg-surface text-primary shadow-sm"
                : "text-text-secondary hover:text-text"
            )}
          >
            <FileText className="h-4 w-4" />
            PDFs ({initialPdfs.length})
          </button>
        </div>
      </div>

      {tab === "posts" ? (
        posts.length === 0 ? (
          <EmptyState
            icon={<Bookmark className="h-6 w-6" />}
            title="No saved posts yet"
            description="Tap the Save icon on any feed post to bookmark useful code snippets and tips."
          />
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={profile}
                onDeleted={(id) =>
                  setPosts((prev) => prev.filter((p) => p.id !== id))
                }
              />
            ))}
          </div>
        )
      ) : (
        <PdfsClient
          profile={profile}
          initialPdfs={initialPdfs}
          showHeader={false}
          allowUpload={false}
        />
      )}
    </div>
  );
}

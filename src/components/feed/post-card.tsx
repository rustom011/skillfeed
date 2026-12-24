"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Heart,
  MessageCircle,
  Bookmark,
  Trash2,
  Target,
  Code2,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { AdminBadge, StreakPill, Pill } from "@/components/ui/badge";
import { CodeBlock } from "@/components/feed/code-block";
import { CommentSection } from "@/components/feed/comment-section";
import { ImageLightbox } from "@/components/feed/image-lightbox";
import {
  toggleBookmarkPostAction,
  toggleLikeAction,
} from "@/actions/social";
import { deletePostAction } from "@/actions/posts";
import { useToast } from "@/components/providers/toast-provider";
import { formatLocalDate } from "@/lib/dates";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { PostCommentWithAuthor, PostWithAuthor, Profile } from "@/types/database";

function renderBodyWithHashtags(
  content: string,
  onTagClick?: (tag: string) => void
) {
  const parts = content.split(/(#[a-zA-Z][a-zA-Z0-9_]{0,30})/g);
  return parts.map((part, idx) => {
    if (/^#[a-zA-Z][a-zA-Z0-9_]{0,30}$/.test(part)) {
      const clean = part.slice(1);
      if (onTagClick) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onTagClick(clean)}
            className="text-primary font-medium hover:underline cursor-pointer"
          >
            {part}
          </button>
        );
      }
      return (
        <Link
          key={idx}
          href={`/?tag=${encodeURIComponent(clean)}`}
          className="text-primary font-medium hover:underline"
        >
          {part}
        </Link>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function PostCard({
  post,
  currentUser,
  onTagClick,
  onDeleted,
}: {
  post: PostWithAuthor;
  currentUser: Profile;
  onTagClick?: (tag: string) => void;
  onDeleted?: (postId: string) => void;
}) {
  const { toast } = useToast();
  const [liked, setLiked] = useState(post.liked_by_me);
  const [likeCount, setLikeCount] = useState(post.like_count);
  const [bookmarked, setBookmarked] = useState(post.bookmarked_by_me);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<PostCommentWithAuthor[]>(
    post.comments ?? []
  );
  const [deleting, setDeleting] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const canDelete =
    post.user_id === currentUser.id || currentUser.role === "admin";

  const handleLike = async () => {
    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!prevLiked);
    setLikeCount(prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1);

    const res = await toggleLikeAction(post.id);
    if (!res.success || !res.data) {
      setLiked(prevLiked);
      setLikeCount(prevCount);
      toast({ title: res.error ?? "Could not update like.", variant: "error" });
      return;
    }
    setLiked(res.data.liked);
    setLikeCount(res.data.likeCount);
  };

  const handleBookmark = async () => {
    const prev = bookmarked;
    setBookmarked(!prev);
    const res = await toggleBookmarkPostAction(post.id);
    if (!res.success || !res.data) {
      setBookmarked(prev);
      toast({ title: res.error ?? "Could not update bookmark.", variant: "error" });
      return;
    }
    setBookmarked(res.data.bookmarked);
    toast({
      title: res.data.bookmarked ? "Saved to bookmarks" : "Removed from bookmarks",
      variant: "info",
    });
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this post permanently?")) return;
    setDeleting(true);
    try {
      const res = await deletePostAction(post.id, formatLocalDate());
      if (!res.success) {
        toast({ title: res.error ?? "Failed to delete post.", variant: "error" });
        return;
      }
      toast({ title: "Post deleted", variant: "info" });
      onDeleted?.(post.id);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <article className="sf-card p-4 sm:p-5 space-y-3 animate-sf-in">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <Link href={`/profile/${post.author.username}`}>
            <Avatar
              src={post.author.avatar_url}
              name={post.author.full_name}
              size="md"
            />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/profile/${post.author.username}`}
                className="text-sm font-bold text-text hover:text-primary transition-colors truncate"
              >
                {post.author.full_name}
              </Link>
              {post.author.role === "admin" && <AdminBadge />}
              <StreakPill streak={post.author.current_streak} />
            </div>
            <p className="text-xs text-text-muted flex items-center gap-1.5 flex-wrap">
              <Link
                href={`/profile/${post.author.username}`}
                className="hover:underline"
              >
                @{post.author.username}
              </Link>
              <span>•</span>
              <time dateTime={post.created_at}>
                {formatRelativeTime(post.created_at)}
              </time>
            </p>
          </div>
        </div>

        {canDelete && (
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="rounded-full p-1.5 text-text-muted hover:text-danger hover:bg-danger-soft transition-colors cursor-pointer"
            title="Delete post"
            aria-label="Delete post"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Meta pills (questions logged / POTD badge) */}
      {(post.questions_count > 0 || post.potd_title) && (
        <div className="flex flex-wrap items-center gap-2">
          {post.potd_title && (
            <Link href="/potd">
              <Pill variant="success">
                <Code2 className="h-3 w-3" />
                POTD: {post.potd_title}
              </Pill>
            </Link>
          )}
          {post.questions_count > 0 && (
            <Pill variant="warning">
              <Target className="h-3 w-3" />
              Logged {post.questions_count}{" "}
              {post.questions_count === 1 ? "question" : "questions"}
            </Pill>
          )}
        </div>
      )}

      {/* Body */}
      <div className="text-sm text-text leading-relaxed whitespace-pre-wrap break-words">
        {renderBodyWithHashtags(post.content, onTagClick)}
      </div>

      {/* Image preview */}
      {post.image_url && (
        <button
          type="button"
          onClick={() => setLightboxSrc(post.image_url)}
          className="block w-full overflow-hidden rounded-xl border border-border bg-surface-muted cursor-zoom-in"
        >
          <img
            src={post.image_url}
            alt={`Attachment by ${post.author.full_name}`}
            className="max-h-[460px] w-full object-contain bg-black/[0.03] dark:bg-black/30 hover:opacity-95 transition-opacity"
            loading="lazy"
          />
        </button>
      )}

      {/* Code snippet */}
      {post.code_snippet && (
        <CodeBlock code={post.code_snippet} language={post.code_language} />
      )}

      {/* Engagement bar */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-subtle">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={handleLike}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
              liked
                ? "text-rose-600 dark:text-rose-400 bg-rose-500/10"
                : "text-text-secondary hover:bg-surface-hover hover:text-text"
            )}
          >
            <Heart className={cn("h-4 w-4", liked && "fill-current")} />
            <span className="tabular-nums">{likeCount}</span>
            <span className="hidden sm:inline">Like</span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((o) => !o)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
              commentsOpen
                ? "text-primary bg-primary-soft"
                : "text-text-secondary hover:bg-surface-hover hover:text-text"
            )}
          >
            <MessageCircle className="h-4 w-4" />
            <span className="tabular-nums">{comments.length}</span>
            <span className="hidden sm:inline">Comment</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleBookmark}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
            bookmarked
              ? "text-primary bg-primary-soft"
              : "text-text-secondary hover:bg-surface-hover hover:text-text"
          )}
          aria-label={bookmarked ? "Remove bookmark" : "Save post"}
        >
          <Bookmark className={cn("h-4 w-4", bookmarked && "fill-current")} />
          <span className="hidden sm:inline">{bookmarked ? "Saved" : "Save"}</span>
        </button>
      </div>

      {commentsOpen && (
        <CommentSection
          postId={post.id}
          currentUser={currentUser}
          comments={comments}
          onCommentsChange={setComments}
        />
      )}

      <ImageLightbox
        src={lightboxSrc}
        alt={`Attachment by ${post.author.full_name}`}
        onClose={() => setLightboxSrc(null)}
      />
    </article>
  );
}

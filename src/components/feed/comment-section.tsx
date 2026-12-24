"use client";

import { useState } from "react";
import Link from "next/link";
import { Send, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { AdminBadge } from "@/components/ui/badge";
import { addCommentAction, deleteCommentAction } from "@/actions/social";
import { useToast } from "@/components/providers/toast-provider";
import { formatRelativeTime } from "@/lib/utils";
import type { PostCommentWithAuthor, Profile } from "@/types/database";

export function CommentSection({
  postId,
  currentUser,
  comments,
  onCommentsChange,
}: {
  postId: string;
  currentUser: Profile;
  comments: PostCommentWithAuthor[];
  onCommentsChange: (next: PostCommentWithAuthor[]) => void;
}) {
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      const res = await addCommentAction(postId, trimmed);
      if (!res.success || !res.data) {
        toast({ title: res.error ?? "Failed to post comment.", variant: "error" });
        return;
      }
      onCommentsChange([...comments, res.data.comment]);
      setText("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    const prev = comments;
    onCommentsChange(comments.filter((c) => c.id !== commentId));
    const res = await deleteCommentAction(commentId);
    if (!res.success) {
      onCommentsChange(prev);
      toast({ title: res.error ?? "Could not delete comment.", variant: "error" });
    }
  };

  return (
    <div className="border-t border-border-subtle pt-3 mt-2 space-y-3">
      <form onSubmit={handleSubmit} className="flex items-start gap-2.5">
        <Avatar
          src={currentUser.avatar_url}
          name={currentUser.full_name}
          size="sm"
        />
        <div className="flex-1 flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a comment or encourage a friend..."
            className="flex-1 h-9 rounded-full bg-surface-muted border border-border px-3.5 text-xs sm:text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary focus:bg-surface transition-colors"
            disabled={submitting}
          />
          <button
            type="submit"
            disabled={submitting || !text.trim()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-40 transition-colors cursor-pointer"
            aria-label="Send comment"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>

      {comments.length > 0 && (
        <div className="space-y-2.5 pt-1">
          {comments.map((comment) => {
            const canDelete =
              comment.user_id === currentUser.id || currentUser.role === "admin";
            return (
              <div key={comment.id} className="flex items-start gap-2.5">
                <Link href={`/profile/${comment.author.username}`}>
                  <Avatar
                    src={comment.author.avatar_url}
                    name={comment.author.full_name}
                    size="sm"
                  />
                </Link>
                <div className="flex-1 min-w-0 rounded-xl bg-surface-muted px-3.5 py-2 border border-border-subtle">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Link
                        href={`/profile/${comment.author.username}`}
                        className="text-xs font-bold text-text hover:text-primary truncate"
                      >
                        {comment.author.full_name}
                      </Link>
                      {comment.author.role === "admin" && (
                        <AdminBadge className="scale-90 origin-left" />
                      )}
                      <span className="text-[10px] text-text-muted shrink-0">
                        {formatRelativeTime(comment.created_at)}
                      </span>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(comment.id)}
                        className="text-text-muted hover:text-danger transition-colors cursor-pointer p-0.5"
                        title="Delete comment"
                        aria-label="Delete comment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs sm:text-[13px] text-text whitespace-pre-wrap break-words leading-relaxed">
                    {comment.content}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

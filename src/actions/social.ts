"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createNotification, ensureUserProfile } from "@/lib/gamification";
import type { ActionResult, PostCommentWithAuthor } from "@/types/database";

export async function toggleLikeAction(
  postId: string
): Promise<ActionResult<{ liked: boolean; likeCount: number }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const actor = await ensureUserProfile(user);
  const admin = createAdminClient();

  const { data: post } = await admin
    .from("posts")
    .select("id, user_id, content")
    .eq("id", postId)
    .maybeSingle();

  if (!post) return { success: false, error: "Post not found." };

  const { data: existing } = await admin
    .from("post_likes")
    .select("id")
    .eq("post_id", postId)
    .eq("user_id", user.id)
    .maybeSingle();

  let liked = false;
  if (existing) {
    await admin.from("post_likes").delete().eq("id", existing.id);
    liked = false;
  } else {
    const { error } = await admin
      .from("post_likes")
      .insert({ post_id: postId, user_id: user.id });
    if (error) return { success: false, error: error.message };
    liked = true;

    if (post.user_id !== user.id) {
      const snippet = post.content.slice(0, 60);
      await createNotification({
        recipientId: post.user_id,
        actorId: user.id,
        type: "like",
        title: `${actor?.full_name ?? "Someone"} liked your post`,
        message: `"${snippet}${post.content.length > 60 ? "..." : ""}"`,
        link: "/",
      });
    }
  }

  const { count } = await admin
    .from("post_likes")
    .select("id", { count: "exact", head: true })
    .eq("post_id", postId);

  revalidatePath("/");
  return {
    success: true,
    data: { liked, likeCount: count ?? 0 },
  };
}

export async function addCommentAction(
  postId: string,
  rawContent: string
): Promise<ActionResult<{ comment: PostCommentWithAuthor }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const content = rawContent.trim();
  if (!content) return { success: false, error: "Comment cannot be empty." };
  if (content.length > 2000) {
    return { success: false, error: "Comment is too long (max 2000 characters)." };
  }

  const actor = await ensureUserProfile(user);
  const admin = createAdminClient();

  const { data: post } = await admin
    .from("posts")
    .select("id, user_id")
    .eq("id", postId)
    .maybeSingle();

  if (!post) return { success: false, error: "Post not found." };

  const { data: inserted, error } = await admin
    .from("post_comments")
    .insert({
      post_id: postId,
      user_id: user.id,
      content,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return { success: false, error: error?.message ?? "Could not add comment." };
  }

  if (post.user_id !== user.id) {
    await createNotification({
      recipientId: post.user_id,
      actorId: user.id,
      type: "comment",
      title: `${actor?.full_name ?? "Someone"} commented on your post`,
      message: `"${content.slice(0, 80)}${content.length > 80 ? "..." : ""}"`,
      link: "/",
    });
  }

  revalidatePath("/");
  return {
    success: true,
    data: {
      comment: {
        ...inserted,
        author: {
          id: actor?.id ?? user.id,
          username: actor?.username ?? "user",
          full_name: actor?.full_name ?? "SkillFeed User",
          avatar_url: actor?.avatar_url ?? null,
          role: actor?.role ?? "member",
        },
      },
    },
  };
}

export async function deleteCommentAction(commentId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const profile = await ensureUserProfile(user);
  const admin = createAdminClient();

  const { data: comment } = await admin
    .from("post_comments")
    .select("id, user_id")
    .eq("id", commentId)
    .maybeSingle();

  if (!comment) return { success: false, error: "Comment not found." };

  if (comment.user_id !== user.id && profile?.role !== "admin") {
    return { success: false, error: "Not authorized to delete this comment." };
  }

  const { error } = await admin.from("post_comments").delete().eq("id", commentId);
  if (error) return { success: false, error: error.message };

  revalidatePath("/");
  return { success: true };
}

export async function toggleBookmarkPostAction(
  postId: string
): Promise<ActionResult<{ bookmarked: boolean }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("bookmarks")
    .select("id")
    .eq("user_id", user.id)
    .eq("post_id", postId)
    .maybeSingle();

  let bookmarked = false;
  if (existing) {
    await admin.from("bookmarks").delete().eq("id", existing.id);
    bookmarked = false;
  } else {
    const { error } = await admin
      .from("bookmarks")
      .insert({ user_id: user.id, post_id: postId });
    if (error) return { success: false, error: error.message };
    bookmarked = true;
  }

  revalidatePath("/");
  revalidatePath("/saved");
  revalidatePath("/profile", "layout");

  return { success: true, data: { bookmarked } };
}

export async function toggleBookmarkPdfAction(
  pdfId: string
): Promise<ActionResult<{ bookmarked: boolean }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("bookmarks")
    .select("id")
    .eq("user_id", user.id)
    .eq("pdf_id", pdfId)
    .maybeSingle();

  let bookmarked = false;
  if (existing) {
    await admin.from("bookmarks").delete().eq("id", existing.id);
    bookmarked = false;
  } else {
    const { error } = await admin
      .from("bookmarks")
      .insert({ user_id: user.id, pdf_id: pdfId });
    if (error) return { success: false, error: error.message };
    bookmarked = true;
  }

  revalidatePath("/pdfs");
  revalidatePath("/saved");
  revalidatePath("/profile", "layout");

  return { success: true, data: { bookmarked } };
}

export async function toggleFollowAction(
  targetUserId: string
): Promise<ActionResult<{ following: boolean }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  if (targetUserId === user.id) {
    return { success: false, error: "You cannot follow yourself." };
  }

  const actor = await ensureUserProfile(user);
  const admin = createAdminClient();

  const { data: existing } = await admin
    .from("follows")
    .select("id")
    .eq("follower_id", user.id)
    .eq("following_id", targetUserId)
    .maybeSingle();

  let following = false;
  if (existing) {
    await admin.from("follows").delete().eq("id", existing.id);
    following = false;
  } else {
    const { error } = await admin
      .from("follows")
      .insert({ follower_id: user.id, following_id: targetUserId });
    if (error) return { success: false, error: error.message };
    following = true;

    await createNotification({
      recipientId: targetUserId,
      actorId: user.id,
      type: "follow",
      title: `${actor?.full_name ?? "Someone"} started following you`,
      message: `Check out @${actor?.username ?? "member"}'s profile and streak.`,
      link: actor?.username ? `/profile/${actor.username}` : "/",
    });
  }

  revalidatePath("/");
  revalidatePath("/leaderboard");
  revalidatePath("/profile", "layout");

  return { success: true, data: { following } };
}

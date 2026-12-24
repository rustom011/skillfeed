import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureUserProfileDetailed } from "@/lib/gamification";
import { formatLocalDate, getGoalDateWindow, shiftDateString } from "@/lib/dates";
import type {
  AdminMemberActivity,
  ChallengeParticipantSummary,
  ChallengeWithStats,
  DailyActivity,
  NotificationWithActor,
  PdfWithAuthor,
  PersonalGoal,
  PostCommentWithAuthor,
  PostWithAuthor,
  PotdWithStats,
  Profile,
  ProfileSummary,
  QuestionLog,
  UserBadge,
} from "@/types/database";

/**
 * Deduplicated per-request auth + profile lookup.
 * Distinguishes unauthenticated users (`!user`) from authenticated users whose
 * profile row could not be loaded (`user && !profile`) so layouts/pages never
 * bounce authenticated users into a `/` <-> `/login` 307 redirect loop.
 */
export const getAuthState = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, user: null, profile: null, profileError: null };
  }

  const { profile, error } = await ensureUserProfileDetailed(user);
  return { supabase, user, profile, profileError: error };
});

export async function getAuthenticatedContext() {
  const state = await getAuthState();
  if (!state.user || !state.profile) return null;
  return { supabase: state.supabase, user: state.user, profile: state.profile };
}

/**
 * For Server Component pages inside `(app)/`: redirects to `/login` ONLY when
 * unauthenticated. When authenticated but profile loading failed, returns
 * `null` so `(app)/layout.tsx` renders the diagnostic card instead of looping.
 */
export async function requirePageContext() {
  const state = await getAuthState();
  if (!state.user) redirect("/login");
  if (!state.profile) return null;
  return { supabase: state.supabase, user: state.user, profile: state.profile };
}

export async function getPersonalGoalForUser(
  userId: string,
  todayStr?: string
): Promise<PersonalGoal | null> {
  const admin = createAdminClient();
  const effectiveToday = todayStr ?? formatLocalDate();

  const { data: goal } = await admin
    .from("personal_goals")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (!goal) return null;

  const window =
    goal.period_type === "custom"
      ? { start_date: goal.start_date as string, end_date: goal.end_date as string }
      : getGoalDateWindow(goal.period_type, effectiveToday);

  const { data: logs } = await admin
    .from("question_logs")
    .select("count")
    .eq("user_id", userId)
    .gte("logged_date", window.start_date)
    .lte("logged_date", window.end_date);

  const liveCount = (logs ?? []).reduce((sum, r) => sum + (r.count || 0), 0);

  return {
    ...(goal as PersonalGoal),
    start_date: window.start_date,
    end_date: window.end_date,
    current_count: liveCount,
  };
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const admin = createAdminClient();
  const { count } = await admin
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .eq("is_read", false);
  return count ?? 0;
}

export async function getNotificationsForUser(
  userId: string,
  limit = 40
): Promise<NotificationWithActor[]> {
  const admin = createAdminClient();
  const { data: rows } = await admin
    .from("notifications")
    .select("*")
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (!rows || rows.length === 0) return [];

  const actorIds = Array.from(
    new Set(rows.map((r) => r.actor_id).filter((id): id is string => Boolean(id)))
  );
  const actorMap = new Map<
    string,
    Pick<Profile, "id" | "username" | "full_name" | "avatar_url">
  >();

  if (actorIds.length > 0) {
    const { data: actors } = await admin
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .in("id", actorIds);
    for (const actor of actors ?? []) {
      actorMap.set(actor.id, actor);
    }
  }

  return rows.map((row) => ({
    ...row,
    actor: row.actor_id ? actorMap.get(row.actor_id) ?? null : null,
  })) as NotificationWithActor[];
}

export async function getTodayActivityCount(
  userId: string,
  todayStr?: string
): Promise<number> {
  const admin = createAdminClient();
  const effectiveToday = todayStr ?? formatLocalDate();
  const { data } = await admin
    .from("daily_activities")
    .select("count")
    .eq("user_id", userId)
    .eq("activity_date", effectiveToday)
    .maybeSingle();
  return data?.count ?? 0;
}

export async function hydratePosts(
  rawPosts: Array<Record<string, unknown>>,
  viewerId: string
): Promise<PostWithAuthor[]> {
  if (rawPosts.length === 0) return [];
  const admin = createAdminClient();

  const postIds = rawPosts.map((p) => p.id as string);
  const userIds = Array.from(new Set(rawPosts.map((p) => p.user_id as string)));
  const potdIds = Array.from(
    new Set(rawPosts.map((p) => p.potd_id as string | null).filter((id): id is string => Boolean(id)))
  );

  const [authorsRes, likesRes, commentsRes, bookmarksRes, potdsRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, username, full_name, avatar_url, role, current_streak")
      .in("id", userIds),
    admin.from("post_likes").select("post_id, user_id").in("post_id", postIds),
    admin
      .from("post_comments")
      .select("id, post_id, user_id, content, created_at")
      .in("post_id", postIds)
      .order("created_at", { ascending: true }),
    admin
      .from("bookmarks")
      .select("post_id")
      .eq("user_id", viewerId)
      .in("post_id", postIds),
    potdIds.length > 0
      ? admin.from("potds").select("id, title").in("id", potdIds)
      : Promise.resolve({ data: [] as Array<{ id: string; title: string }> }),
  ]);

  const authorMap = new Map(
    (authorsRes.data ?? []).map((a) => [a.id as string, a])
  );
  const potdTitleMap = new Map(
    (potdsRes.data ?? []).map((p) => [p.id as string, p.title as string])
  );
  const myBookmarks = new Set(
    (bookmarksRes.data ?? []).map((b) => b.post_id as string)
  );

  // Fetch comment authors
  const commentUserIds = Array.from(
    new Set((commentsRes.data ?? []).map((c) => c.user_id as string))
  );
  const missingCommentUserIds = commentUserIds.filter((id) => !authorMap.has(id));
  if (missingCommentUserIds.length > 0) {
    const { data: extraAuthors } = await admin
      .from("profiles")
      .select("id, username, full_name, avatar_url, role, current_streak")
      .in("id", missingCommentUserIds);
    for (const a of extraAuthors ?? []) {
      authorMap.set(a.id as string, a);
    }
  }

  const likesCountMap = new Map<string, number>();
  const myLikes = new Set<string>();
  for (const like of likesRes.data ?? []) {
    const pid = like.post_id as string;
    likesCountMap.set(pid, (likesCountMap.get(pid) ?? 0) + 1);
    if (like.user_id === viewerId) myLikes.add(pid);
  }

  const commentsMap = new Map<string, PostCommentWithAuthor[]>();
  for (const c of commentsRes.data ?? []) {
    const pid = c.post_id as string;
    const author = authorMap.get(c.user_id as string) ?? {
      id: c.user_id as string,
      username: "user",
      full_name: "SkillFeed User",
      avatar_url: null,
      role: "member" as const,
      current_streak: 0,
    };
    const arr = commentsMap.get(pid) ?? [];
    arr.push({
      id: c.id as string,
      post_id: pid,
      user_id: c.user_id as string,
      content: c.content as string,
      created_at: c.created_at as string,
      author,
    });
    commentsMap.set(pid, arr);
  }

  return rawPosts.map((p) => {
    const pid = p.id as string;
    const author = authorMap.get(p.user_id as string) ?? {
      id: p.user_id as string,
      username: "user",
      full_name: "SkillFeed User",
      avatar_url: null,
      role: "member" as const,
      current_streak: 0,
    };
    const postComments = commentsMap.get(pid) ?? [];
    return {
      ...(p as unknown as PostWithAuthor),
      hashtags: (p.hashtags as string[]) ?? [],
      author,
      like_count: likesCountMap.get(pid) ?? 0,
      comment_count: postComments.length,
      liked_by_me: myLikes.has(pid),
      bookmarked_by_me: myBookmarks.has(pid),
      comments: postComments,
      potd_title: p.potd_id ? potdTitleMap.get(p.potd_id as string) ?? null : null,
    };
  });
}

export async function getFeedPosts(options: {
  viewerId: string;
  tab?: "all" | "following";
  tag?: string;
  limit?: number;
}): Promise<PostWithAuthor[]> {
  const admin = createAdminClient();
  const limit = options.limit ?? 30;

  let query = admin
    .from("posts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (options.tab === "following") {
    const { data: followRows } = await admin
      .from("follows")
      .select("following_id")
      .eq("follower_id", options.viewerId);

    const followingIds = (followRows ?? []).map((f) => f.following_id as string);
    // Include viewer's own posts so Following feed feels natural
    followingIds.push(options.viewerId);
    query = query.in("user_id", followingIds);
  }

  if (options.tag) {
    const cleanTag = options.tag.replace(/^#+/, "").trim();
    if (cleanTag) {
      query = query.contains("hashtags", [cleanTag]);
    }
  }

  const { data: posts } = await query;
  if (!posts || posts.length === 0) return [];
  return hydratePosts(posts as Array<Record<string, unknown>>, options.viewerId);
}

export async function getRightSidebarData(viewerId: string, todayStr?: string) {
  const admin = createAdminClient();
  const effectiveToday = todayStr ?? formatLocalDate();

  const [potdRes, challengesRes, topUsersRes, latestPdfsRes] = await Promise.all([
    admin
      .from("potds")
      .select("*")
      .lte("potd_date", effectiveToday)
      .order("potd_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("challenges")
      .select("*")
      .gte("end_date", effectiveToday)
      .order("end_date", { ascending: true })
      .limit(3),
    admin
      .from("profiles")
      .select(
        "id, username, full_name, avatar_url, bio, role, reward_points, total_questions_solved, total_active_days, current_streak, longest_streak, last_active_date"
      )
      .order("reward_points", { ascending: false })
      .order("current_streak", { ascending: false })
      .limit(5),
    admin
      .from("pdfs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(4),
  ]);

  let todayPotd: PotdWithStats | null = null;
  if (potdRes.data) {
    const [hydrated] = await hydratePotds([potdRes.data], viewerId);
    todayPotd = hydrated ?? null;
  }

  const activeChallenges = await hydrateChallenges(
    challengesRes.data ?? [],
    viewerId,
    false
  );

  const latestPdfs = await hydratePdfs(latestPdfsRes.data ?? [], viewerId);

  return {
    todayPotd,
    activeChallenges,
    miniLeaderboard: (topUsersRes.data ?? []) as ProfileSummary[],
    latestPdfs,
  };
}

export async function hydratePotds(
  potds: Array<Record<string, unknown>>,
  viewerId: string
): Promise<PotdWithStats[]> {
  if (potds.length === 0) return [];
  const admin = createAdminClient();
  const potdIds = potds.map((p) => p.id as string);

  const { data: solves } = await admin
    .from("potd_solves")
    .select("potd_id, user_id")
    .in("potd_id", potdIds);

  const solverIds = Array.from(new Set((solves ?? []).map((s) => s.user_id as string)));
  const profileMap = new Map<
    string,
    Pick<Profile, "id" | "username" | "full_name" | "avatar_url">
  >();

  if (solverIds.length > 0) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .in("id", solverIds);
    for (const pr of profiles ?? []) {
      profileMap.set(pr.id as string, pr);
    }
  }

  return potds.map((potd) => {
    const pid = potd.id as string;
    const potdSolves = (solves ?? []).filter((s) => s.potd_id === pid);
    return {
      ...(potd as unknown as PotdWithStats),
      topic_tags: (potd.topic_tags as string[]) ?? [],
      solve_count: potdSolves.length,
      solved_by_me: potdSolves.some((s) => s.user_id === viewerId),
      solvers: potdSolves
        .map((s) => profileMap.get(s.user_id as string))
        .filter((x): x is Pick<Profile, "id" | "username" | "full_name" | "avatar_url"> =>
          Boolean(x)
        ),
    };
  });
}

export async function getPotdPageData(viewerId: string, todayStr?: string) {
  const admin = createAdminClient();
  const effectiveToday = todayStr ?? formatLocalDate();

  const { data: potds } = await admin
    .from("potds")
    .select("*")
    .order("potd_date", { ascending: false })
    .limit(60);

  const hydrated = await hydratePotds((potds ?? []) as Array<Record<string, unknown>>, viewerId);
  const todayPotd =
    hydrated.find((p) => p.potd_date === effectiveToday) ??
    hydrated.find((p) => p.potd_date <= effectiveToday) ??
    null;
  const archive = hydrated.filter((p) => p.id !== todayPotd?.id);

  return { todayPotd, archive, todayStr: effectiveToday };
}

export async function hydrateChallenges(
  challenges: Array<Record<string, unknown>>,
  viewerId: string,
  includeParticipants = false
): Promise<ChallengeWithStats[]> {
  if (challenges.length === 0) return [];
  const admin = createAdminClient();
  const ids = challenges.map((c) => c.id as string);

  const { data: participants } = await admin
    .from("challenge_participants")
    .select("*")
    .in("challenge_id", ids);

  // Also fetch viewer's question logs across the widest span to ensure live accuracy
  const minStart = challenges.reduce(
    (min, c) => ((c.start_date as string) < min ? (c.start_date as string) : min),
    challenges[0].start_date as string
  );
  const maxEnd = challenges.reduce(
    (max, c) => ((c.end_date as string) > max ? (c.end_date as string) : max),
    challenges[0].end_date as string
  );

  const { data: viewerLogs } = await admin
    .from("question_logs")
    .select("count, logged_date")
    .eq("user_id", viewerId)
    .gte("logged_date", minStart)
    .lte("logged_date", maxEnd);

  const userIds = Array.from(
    new Set((participants ?? []).map((p) => p.user_id as string))
  );
  const profileMap = new Map<
    string,
    Pick<Profile, "id" | "username" | "full_name" | "avatar_url" | "role">
  >();

  if (userIds.length > 0) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, username, full_name, avatar_url, role")
      .in("id", userIds);
    for (const pr of profiles ?? []) {
      profileMap.set(pr.id as string, pr);
    }
  }

  return challenges.map((ch) => {
    const cid = ch.id as string;
    const chParticipants = (participants ?? []).filter((p) => p.challenge_id === cid);
    const mine = chParticipants.find((p) => p.user_id === viewerId);

    const liveViewerProgress = (viewerLogs ?? [])
      .filter(
        (l) =>
          (l.logged_date as string) >= (ch.start_date as string) &&
          (l.logged_date as string) <= (ch.end_date as string)
      )
      .reduce((sum, l) => sum + ((l.count as number) || 0), 0);

    const completers = chParticipants
      .filter((p) => p.is_completed)
      .map((p) => {
        const pr = profileMap.get(p.user_id as string);
        if (!pr) return null;
        return {
          id: pr.id,
          username: pr.username,
          full_name: pr.full_name,
          avatar_url: pr.avatar_url,
          completed_at: (p.completed_at as string | null) ?? null,
        };
      })
      .filter(
        (
          x
        ): x is Pick<Profile, "id" | "username" | "full_name" | "avatar_url"> & {
          completed_at: string | null;
        } => Boolean(x)
      );

    const summaryParticipants: ChallengeParticipantSummary[] | undefined =
      includeParticipants
        ? chParticipants
            .map((p) => {
              const pr = profileMap.get(p.user_id as string);
              if (!pr) return null;
              return {
                user_id: p.user_id as string,
                questions_completed: p.questions_completed as number,
                is_completed: p.is_completed as boolean,
                points_awarded: p.points_awarded as boolean,
                completed_at: (p.completed_at as string | null) ?? null,
                profile: pr,
              };
            })
            .filter((x): x is ChallengeParticipantSummary => Boolean(x))
            .sort((a, b) => b.questions_completed - a.questions_completed)
        : undefined;

    return {
      ...(ch as unknown as ChallengeWithStats),
      my_progress: Math.max(mine?.questions_completed ?? 0, liveViewerProgress),
      my_completed: Boolean(mine?.is_completed),
      my_points_awarded: Boolean(mine?.points_awarded),
      completed_count: completers.length,
      completers,
      participants: summaryParticipants,
    };
  });
}

export async function getChallengesPageData(viewerId: string, todayStr?: string) {
  const admin = createAdminClient();
  const effectiveToday = todayStr ?? formatLocalDate();

  const [challengesRes, personalGoal, recentLogsRes] = await Promise.all([
    admin.from("challenges").select("*").order("end_date", { ascending: false }).limit(50),
    getPersonalGoalForUser(viewerId, effectiveToday),
    admin
      .from("question_logs")
      .select("*")
      .eq("user_id", viewerId)
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const all = await hydrateChallenges(
    (challengesRes.data ?? []) as Array<Record<string, unknown>>,
    viewerId,
    true
  );

  const active = all
    .filter((c) => c.end_date >= effectiveToday)
    .sort((a, b) => a.end_date.localeCompare(b.end_date));
  const past = all.filter((c) => c.end_date < effectiveToday);

  return {
    active,
    past,
    personalGoal,
    recentLogs: (recentLogsRes.data ?? []) as QuestionLog[],
    todayStr: effectiveToday,
  };
}

export async function hydratePdfs(
  rawPdfs: Array<Record<string, unknown>>,
  viewerId: string
): Promise<PdfWithAuthor[]> {
  if (rawPdfs.length === 0) return [];
  const admin = createAdminClient();

  const pdfIds = rawPdfs.map((p) => p.id as string);
  const userIds = Array.from(new Set(rawPdfs.map((p) => p.user_id as string)));

  const [authorsRes, bookmarksRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, username, full_name, avatar_url, role")
      .in("id", userIds),
    admin
      .from("bookmarks")
      .select("pdf_id")
      .eq("user_id", viewerId)
      .in("pdf_id", pdfIds),
  ]);

  const authorMap = new Map(
    (authorsRes.data ?? []).map((a) => [a.id as string, a])
  );
  const myBookmarks = new Set(
    (bookmarksRes.data ?? []).map((b) => b.pdf_id as string)
  );

  return rawPdfs.map((pdf) => ({
    ...(pdf as unknown as PdfWithAuthor),
    tags: (pdf.tags as string[]) ?? [],
    author: authorMap.get(pdf.user_id as string) ?? {
      id: pdf.user_id as string,
      username: "user",
      full_name: "SkillFeed User",
      avatar_url: null,
      role: "member" as const,
    },
    bookmarked_by_me: myBookmarks.has(pdf.id as string),
  }));
}

export async function getPdfsData(viewerId: string): Promise<PdfWithAuthor[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("pdfs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  return hydratePdfs((data ?? []) as Array<Record<string, unknown>>, viewerId);
}

export async function getSavedData(viewerId: string) {
  const admin = createAdminClient();
  const { data: bookmarks } = await admin
    .from("bookmarks")
    .select("post_id, pdf_id, created_at")
    .eq("user_id", viewerId)
    .order("created_at", { ascending: false });

  const postIds = (bookmarks ?? [])
    .map((b) => b.post_id as string | null)
    .filter((id): id is string => Boolean(id));
  const pdfIds = (bookmarks ?? [])
    .map((b) => b.pdf_id as string | null)
    .filter((id): id is string => Boolean(id));

  const [postsRes, pdfsRes] = await Promise.all([
    postIds.length > 0
      ? admin.from("posts").select("*").in("id", postIds)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    pdfIds.length > 0
      ? admin.from("pdfs").select("*").in("id", pdfIds)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
  ]);

  const postOrder = new Map(postIds.map((id, idx) => [id, idx]));
  const pdfOrder = new Map(pdfIds.map((id, idx) => [id, idx]));

  const sortedPosts = [...(postsRes.data ?? [])].sort(
    (a, b) => (postOrder.get(a.id as string) ?? 0) - (postOrder.get(b.id as string) ?? 0)
  );
  const sortedPdfs = [...(pdfsRes.data ?? [])].sort(
    (a, b) => (pdfOrder.get(a.id as string) ?? 0) - (pdfOrder.get(b.id as string) ?? 0)
  );

  const [savedPosts, savedPdfs] = await Promise.all([
    hydratePosts(sortedPosts as Array<Record<string, unknown>>, viewerId),
    hydratePdfs(sortedPdfs as Array<Record<string, unknown>>, viewerId),
  ]);

  return { savedPosts, savedPdfs };
}

export async function getLeaderboardData(viewerId: string) {
  const admin = createAdminClient();
  const [profilesRes, followsRes] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, username, full_name, avatar_url, bio, role, reward_points, total_questions_solved, total_active_days, current_streak, longest_streak, last_active_date"
      )
      .order("reward_points", { ascending: false })
      .limit(100),
    admin.from("follows").select("following_id").eq("follower_id", viewerId),
  ]);

  const followingIds = (followsRes.data ?? []).map((f) => f.following_id as string);
  return {
    members: (profilesRes.data ?? []) as ProfileSummary[],
    followingIds,
  };
}

export async function getProfilePageData(username: string, viewerId: string) {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle();

  if (!profile) return null;

  const isOwner = profile.id === viewerId;
  const oneYearAgo = shiftDateString(formatLocalDate(), -370);

  const [
    postsRes,
    pdfsRes,
    activitiesRes,
    badgesRes,
    followersRes,
    followingRes,
    personalGoal,
    savedData,
  ] = await Promise.all([
    admin
      .from("posts")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("pdfs")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("daily_activities")
      .select("id, user_id, activity_date, count")
      .eq("user_id", profile.id)
      .gte("activity_date", oneYearAgo),
    admin
      .from("user_badges")
      .select("*")
      .eq("user_id", profile.id)
      .order("earned_at", { ascending: true }),
    admin.from("follows").select("follower_id").eq("following_id", profile.id),
    admin.from("follows").select("following_id").eq("follower_id", profile.id),
    isOwner ? getPersonalGoalForUser(profile.id) : Promise.resolve(null),
    isOwner ? getSavedData(profile.id) : Promise.resolve({ savedPosts: [], savedPdfs: [] }),
  ]);

  const followerIds = (followersRes.data ?? []).map((f) => f.follower_id as string);
  const followingIds = (followingRes.data ?? []).map((f) => f.following_id as string);
  const allFollowIds = Array.from(new Set([...followerIds, ...followingIds]));

  const followProfileMap = new Map<string, ProfileSummary>();
  if (allFollowIds.length > 0) {
    const { data: fp } = await admin
      .from("profiles")
      .select(
        "id, username, full_name, avatar_url, bio, role, reward_points, total_questions_solved, total_active_days, current_streak, longest_streak, last_active_date"
      )
      .in("id", allFollowIds);
    for (const p of fp ?? []) {
      followProfileMap.set(p.id as string, p as ProfileSummary);
    }
  }

  const { data: viewerFollows } = await admin
    .from("follows")
    .select("following_id")
    .eq("follower_id", viewerId);
  const viewerFollowingIds = (viewerFollows ?? []).map((f) => f.following_id as string);

  const [posts, pdfs] = await Promise.all([
    hydratePosts((postsRes.data ?? []) as Array<Record<string, unknown>>, viewerId),
    hydratePdfs((pdfsRes.data ?? []) as Array<Record<string, unknown>>, viewerId),
  ]);

  return {
    profile: profile as Profile,
    isOwner,
    isFollowing: followerIds.includes(viewerId),
    posts,
    pdfs,
    savedPosts: savedData.savedPosts,
    savedPdfs: savedData.savedPdfs,
    activities: (activitiesRes.data ?? []) as DailyActivity[],
    badges: (badgesRes.data ?? []) as UserBadge[],
    followers: followerIds
      .map((id) => followProfileMap.get(id))
      .filter((x): x is ProfileSummary => Boolean(x)),
    following: followingIds
      .map((id) => followProfileMap.get(id))
      .filter((x): x is ProfileSummary => Boolean(x)),
    viewerFollowingIds,
    personalGoal,
  };
}

export async function getSearchData(query: string, viewerId: string) {
  const q = query.trim();
  if (!q) {
    return { posts: [], members: [], pdfs: [], followingIds: [] as string[] };
  }

  const cleanTag = q.replace(/^#+/, "");
  const admin = createAdminClient();
  const ilikePattern = `%${q.replace(/[%_]/g, "\\$&")}%`;

  const [postsByText, postsByTag, membersRes, pdfsByText, pdfsByTag, followsRes] =
    await Promise.all([
      admin
        .from("posts")
        .select("*")
        .ilike("content", ilikePattern)
        .order("created_at", { ascending: false })
        .limit(25),
      admin
        .from("posts")
        .select("*")
        .contains("hashtags", [cleanTag])
        .order("created_at", { ascending: false })
        .limit(25),
      admin
        .from("profiles")
        .select(
          "id, username, full_name, avatar_url, bio, role, reward_points, total_questions_solved, total_active_days, current_streak, longest_streak, last_active_date"
        )
        .or(`username.ilike.${ilikePattern},full_name.ilike.${ilikePattern}`)
        .limit(20),
      admin
        .from("pdfs")
        .select("*")
        .or(`title.ilike.${ilikePattern},description.ilike.${ilikePattern}`)
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("pdfs")
        .select("*")
        .contains("tags", [cleanTag])
        .order("created_at", { ascending: false })
        .limit(20),
      admin.from("follows").select("following_id").eq("follower_id", viewerId),
    ]);

  const seenPostIds = new Set<string>();
  const mergedPosts: Array<Record<string, unknown>> = [];
  for (const p of [...(postsByText.data ?? []), ...(postsByTag.data ?? [])]) {
    if (!seenPostIds.has(p.id as string)) {
      seenPostIds.add(p.id as string);
      mergedPosts.push(p as Record<string, unknown>);
    }
  }

  const seenPdfIds = new Set<string>();
  const mergedPdfs: Array<Record<string, unknown>> = [];
  for (const pdf of [...(pdfsByText.data ?? []), ...(pdfsByTag.data ?? [])]) {
    if (!seenPdfIds.has(pdf.id as string)) {
      seenPdfIds.add(pdf.id as string);
      mergedPdfs.push(pdf as Record<string, unknown>);
    }
  }

  const [posts, pdfs] = await Promise.all([
    hydratePosts(mergedPosts, viewerId),
    hydratePdfs(mergedPdfs, viewerId),
  ]);

  return {
    posts,
    members: (membersRes.data ?? []) as ProfileSummary[],
    pdfs,
    followingIds: (followsRes.data ?? []).map((f) => f.following_id as string),
  };
}

export async function getAdminDashboardData(viewerId: string, todayStr?: string) {
  const admin = createAdminClient();
  const effectiveToday = todayStr ?? formatLocalDate();

  const [
    profilesRes,
    postsTodayRes,
    potdSolvesTodayRes,
    questionLogsTodayRes,
    pdfsTodayRes,
    potdsRes,
    challengesRes,
    recentPostsRes,
    recentPdfsRes,
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("*")
      .order("reward_points", { ascending: false }),
    admin
      .from("posts")
      .select("user_id")
      .eq("activity_date", effectiveToday),
    admin
      .from("potd_solves")
      .select("user_id")
      .eq("solved_date", effectiveToday),
    admin
      .from("question_logs")
      .select("user_id, count")
      .eq("logged_date", effectiveToday),
    admin
      .from("pdfs")
      .select("user_id, created_at")
      .gte("created_at", `${effectiveToday}T00:00:00.000Z`),
    admin.from("potds").select("*").order("potd_date", { ascending: false }).limit(50),
    admin.from("challenges").select("*").order("end_date", { ascending: false }).limit(50),
    admin.from("posts").select("*").order("created_at", { ascending: false }).limit(40),
    admin.from("pdfs").select("*").order("created_at", { ascending: false }).limit(40),
  ]);

  const postsCountMap = new Map<string, number>();
  for (const r of postsTodayRes.data ?? []) {
    postsCountMap.set(r.user_id, (postsCountMap.get(r.user_id) ?? 0) + 1);
  }
  const potdsCountMap = new Map<string, number>();
  for (const r of potdSolvesTodayRes.data ?? []) {
    potdsCountMap.set(r.user_id, (potdsCountMap.get(r.user_id) ?? 0) + 1);
  }
  const questionsCountMap = new Map<string, number>();
  for (const r of questionLogsTodayRes.data ?? []) {
    questionsCountMap.set(
      r.user_id,
      (questionsCountMap.get(r.user_id) ?? 0) + (r.count || 0)
    );
  }
  const pdfsCountMap = new Map<string, number>();
  for (const r of pdfsTodayRes.data ?? []) {
    pdfsCountMap.set(r.user_id, (pdfsCountMap.get(r.user_id) ?? 0) + 1);
  }

  const memberActivities: AdminMemberActivity[] = (profilesRes.data ?? []).map((pr) => {
    const posts_today = postsCountMap.get(pr.id) ?? 0;
    const potds_today = potdsCountMap.get(pr.id) ?? 0;
    const questions_today = questionsCountMap.get(pr.id) ?? 0;
    const pdfs_today = pdfsCountMap.get(pr.id) ?? 0;
    const active_today =
      posts_today > 0 ||
      potds_today > 0 ||
      questions_today > 0 ||
      pdfs_today > 0 ||
      pr.last_active_date === effectiveToday;

    return {
      profile: pr as Profile,
      active_today,
      posts_today,
      potds_today,
      questions_today,
      pdfs_today,
    };
  });

  const [potds, challenges, recentPosts, recentPdfs] = await Promise.all([
    hydratePotds((potdsRes.data ?? []) as Array<Record<string, unknown>>, viewerId),
    hydrateChallenges(
      (challengesRes.data ?? []) as Array<Record<string, unknown>>,
      viewerId,
      true
    ),
    hydratePosts((recentPostsRes.data ?? []) as Array<Record<string, unknown>>, viewerId),
    hydratePdfs((recentPdfsRes.data ?? []) as Array<Record<string, unknown>>, viewerId),
  ]);

  return {
    todayStr: effectiveToday,
    memberActivities,
    potds,
    challenges,
    recentPosts,
    recentPdfs,
  };
}

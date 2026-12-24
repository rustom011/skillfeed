import "server-only";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { badgeMap, type BadgeKey } from "@/config/site";
import {
  computeStreaks,
  formatLocalDate,
  getGoalDateWindow,
  isValidDateString,
} from "@/lib/dates";
import type { NotificationType, Profile } from "@/types/database";

function normalizeEmail(email: string | undefined | null): string {
  return (email ?? "").trim().toLowerCase();
}

export function isConfiguredAdminEmail(email: string | undefined | null): boolean {
  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  return Boolean(adminEmail) && normalizeEmail(email) === adminEmail;
}

/**
 * Ensures a profile row exists for the authenticated user and automatically
 * promotes them to `admin` if their email matches `ADMIN_EMAIL`.
 * Returns both the profile and any error message so callers can surface
 * actionable diagnostics instead of silently redirecting in a loop.
 */
export async function ensureUserProfileDetailed(user: User): Promise<{
  profile: Profile | null;
  error: string | null;
}> {
  let admin;
  try {
    admin = createAdminClient();
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Missing Supabase admin configuration.";
    console.error("[SkillFeed] ensureUserProfile admin client error:", message);
    return { profile: null, error: message };
  }

  const shouldBeAdmin = isConfiguredAdminEmail(user.email);

  const promoteIfNeeded = async (profileRow: Profile): Promise<Profile> => {
    if (shouldBeAdmin && profileRow.role !== "admin") {
      const { data: promoted, error: promoteError } = await admin
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", user.id)
        .select("*")
        .maybeSingle();
      if (promoteError) {
        console.error("[SkillFeed] admin promotion error:", promoteError.message);
        return profileRow;
      }
      return (promoted as Profile) ?? profileRow;
    }
    return profileRow;
  };

  const { data: existing, error: fetchError } = await admin
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (fetchError) {
    console.error("[SkillFeed] fetch profile error:", fetchError.message);
    return { profile: null, error: fetchError.message };
  }

  if (existing) {
    return { profile: await promoteIfNeeded(existing as Profile), error: null };
  }

  const email = user.email ?? "";
  const rawName =
    (user.user_metadata?.full_name as string | undefined) ||
    email.split("@")[0] ||
    "Coder";
  const rawBase = (
    (user.user_metadata?.username as string | undefined) ||
    email.split("@")[0] ||
    "coder"
  )
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);

  const base = rawBase.length >= 3 ? rawBase : `${rawBase}dev`;
  let candidate = base;
  for (let i = 1; i <= 25; i++) {
    const { data: taken, error: checkError } = await admin
      .from("profiles")
      .select("id")
      .eq("username", candidate)
      .maybeSingle();
    if (checkError) {
      console.error("[SkillFeed] username check error:", checkError.message);
      return { profile: null, error: checkError.message };
    }
    if (!taken) break;
    candidate = `${base.slice(0, 18)}${i}`;
  }

  let lastInsertError: string | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const attemptUsername =
      attempt === 0
        ? candidate
        : `${base.slice(0, 16)}${Math.floor(1000 + Math.random() * 9000)}`;

    const { data: created, error: insertError } = await admin
      .from("profiles")
      .insert({
        id: user.id,
        username: attemptUsername,
        full_name: rawName,
        email,
        avatar_url: (user.user_metadata?.avatar_url as string | undefined) || null,
        role: shouldBeAdmin ? "admin" : "member",
      })
      .select("*")
      .maybeSingle();

    if (!insertError && created) {
      return { profile: created as Profile, error: null };
    }

    if (insertError?.code === "23505") {
      // Either another concurrent call / DB trigger already created this user's
      // profile row, or the candidate username collided. Check by id first.
      const { data: raceRow } = await admin
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (raceRow) {
        return { profile: await promoteIfNeeded(raceRow as Profile), error: null };
      }
      lastInsertError = insertError.message;
      continue;
    }

    lastInsertError = insertError?.message ?? "Failed to create profile row.";
    console.error("[SkillFeed] insert profile error:", lastInsertError);
    break;
  }

  return { profile: null, error: lastInsertError };
}

export async function ensureUserProfile(user: User): Promise<Profile | null> {
  const { profile } = await ensureUserProfileDetailed(user);
  return profile;
}

export async function createNotification(params: {
  recipientId: string;
  actorId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  if (params.actorId && params.recipientId === params.actorId) return;
  const admin = createAdminClient();
  await admin.from("notifications").insert({
    recipient_id: params.recipientId,
    actor_id: params.actorId ?? null,
    type: params.type,
    title: params.title,
    message: params.message,
    link: params.link ?? "/",
  });
}

export async function broadcastNotificationToOthers(params: {
  actorId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  const admin = createAdminClient();
  const { data: users } = await admin
    .from("profiles")
    .select("id")
    .neq("id", params.actorId);

  if (!users || users.length === 0) return;

  const rows = users.map((u) => ({
    recipient_id: u.id,
    actor_id: params.actorId,
    type: params.type,
    title: params.title,
    message: params.message,
    link: params.link ?? "/",
  }));

  await admin.from("notifications").insert(rows);
}

export async function recalculateUserStreaks(
  userId: string,
  todayStr?: string
): Promise<{
  totalActiveDays: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
}> {
  const admin = createAdminClient();
  const effectiveToday = isValidDateString(todayStr) ? todayStr : formatLocalDate();

  const { data: rows } = await admin
    .from("daily_activities")
    .select("activity_date, count")
    .eq("user_id", userId)
    .gt("count", 0);

  const activeDates = (rows ?? []).map((r) => r.activity_date as string);
  const stats = computeStreaks(activeDates, effectiveToday);

  await admin
    .from("profiles")
    .update({
      total_active_days: stats.totalActiveDays,
      current_streak: stats.currentStreak,
      longest_streak: stats.longestStreak,
      last_active_date: stats.lastActiveDate,
    })
    .eq("id", userId);

  return stats;
}

export async function recordDailyActivity(
  userId: string,
  activityDate: string,
  delta: number,
  todayStr?: string
): Promise<void> {
  if (delta === 0) return;
  const admin = createAdminClient();
  const dateStr = isValidDateString(activityDate) ? activityDate : formatLocalDate();

  await admin.rpc("increment_daily_activity", {
    p_user_id: userId,
    p_activity_date: dateStr,
    p_delta: delta,
  });

  await recalculateUserStreaks(userId, todayStr ?? dateStr);
}

export async function recalculateTotalQuestions(userId: string): Promise<number> {
  const admin = createAdminClient();
  const { data: logs } = await admin
    .from("question_logs")
    .select("count")
    .eq("user_id", userId);

  const total = (logs ?? []).reduce((sum, row) => sum + (row.count || 0), 0);

  await admin
    .from("profiles")
    .update({ total_questions_solved: total })
    .eq("id", userId);

  return total;
}

export async function syncPersonalGoalProgress(
  userId: string,
  todayStr?: string
): Promise<number> {
  const admin = createAdminClient();
  const effectiveToday = isValidDateString(todayStr) ? todayStr : formatLocalDate();

  const { data: goal } = await admin
    .from("personal_goals")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (!goal) return 0;

  let startDate = goal.start_date as string;
  let endDate = goal.end_date as string;

  // Keep recurring daily/weekly/monthly goals aligned with the current period
  if (goal.period_type !== "custom") {
    const window = getGoalDateWindow(goal.period_type, effectiveToday);
    startDate = window.start_date;
    endDate = window.end_date;
  }

  const { data: logs } = await admin
    .from("question_logs")
    .select("count")
    .eq("user_id", userId)
    .gte("logged_date", startDate)
    .lte("logged_date", endDate);

  const currentCount = (logs ?? []).reduce((sum, row) => sum + (row.count || 0), 0);

  await admin
    .from("personal_goals")
    .update({
      current_count: currentCount,
      start_date: startDate,
      end_date: endDate,
    })
    .eq("id", goal.id);

  return currentCount;
}

/**
 * Re-evaluates all challenges whose window includes `loggedDate` (or active challenges)
 * and atomically credits reward points exactly once when the user hits the target
 * before or on the challenge deadline.
 */
export async function evaluateAndAwardChallenges(
  userId: string,
  loggedDate?: string
): Promise<Array<{ title: string; points: number }>> {
  const admin = createAdminClient();
  const effectiveDate = isValidDateString(loggedDate) ? loggedDate : formatLocalDate();

  // Only evaluate challenges that are currently eligible on effectiveDate
  // (or already tracked for the user).
  const { data: challenges } = await admin
    .from("challenges")
    .select("*")
    .lte("start_date", effectiveDate)
    .gte("end_date", effectiveDate);

  if (!challenges || challenges.length === 0) return [];

  const newlyCompleted: Array<{ title: string; points: number }> = [];

  for (const challenge of challenges) {
    const { data: logs } = await admin
      .from("question_logs")
      .select("count")
      .eq("user_id", userId)
      .gte("logged_date", challenge.start_date)
      .lte("logged_date", challenge.end_date);

    const completedCount = (logs ?? []).reduce((sum, row) => sum + (row.count || 0), 0);

    const { data: rpcRes } = await admin.rpc("award_challenge_points", {
      p_challenge_id: challenge.id,
      p_user_id: userId,
      p_questions_completed: completedCount,
    });

    const row = Array.isArray(rpcRes) ? rpcRes[0] : rpcRes;
    if (row?.newly_awarded) {
      const pts = Number(row.reward_points_awarded || challenge.reward_points);
      newlyCompleted.push({ title: challenge.title, points: pts });

      await createNotification({
        recipientId: userId,
        actorId: null,
        type: "reward",
        title: `Challenge Completed! +${pts} pts`,
        message: `You completed "${challenge.title}" and earned ${pts} Reward Points!`,
        link: "/challenges",
      });
    }
  }

  return newlyCompleted;
}

/**
 * Checks all 7 automatic achievement badges and awards any newly qualified ones.
 */
export async function evaluateAndAwardBadges(userId: string): Promise<BadgeKey[]> {
  const admin = createAdminClient();

  const [
    profileRes,
    existingBadgesRes,
    postsCountRes,
    potdsCountRes,
    pdfsCountRes,
    completedChallengesRes,
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("current_streak, longest_streak, total_questions_solved")
      .eq("id", userId)
      .single(),
    admin.from("user_badges").select("badge_key").eq("user_id", userId),
    admin.from("posts").select("id", { count: "exact", head: true }).eq("user_id", userId),
    admin
      .from("potd_solves")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
    admin.from("pdfs").select("id", { count: "exact", head: true }).eq("user_id", userId),
    admin
      .from("challenge_participants")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_completed", true),
  ]);

  const profile = profileRes.data;
  if (!profile) return [];

  const owned = new Set<string>(
    (existingBadgesRes.data ?? []).map((b) => b.badge_key as string)
  );
  const postsCount = postsCountRes.count ?? 0;
  const potdsCount = potdsCountRes.count ?? 0;
  const pdfsCount = pdfsCountRes.count ?? 0;
  const completedChallenges = completedChallengesRes.count ?? 0;
  const bestStreak = Math.max(profile.current_streak ?? 0, profile.longest_streak ?? 0);
  const totalQuestions = profile.total_questions_solved ?? 0;

  const eligible: BadgeKey[] = [];
  if (postsCount >= 1) eligible.push("first_step");
  if (bestStreak >= 7) eligible.push("streak_7");
  if (bestStreak >= 30) eligible.push("streak_30");
  if (potdsCount >= 5) eligible.push("potd_solver");
  if (completedChallenges >= 1) eligible.push("challenge_winner");
  if (totalQuestions >= 100) eligible.push("questions_100");
  if (pdfsCount >= 3) eligible.push("resource_sharer");

  const toAward = eligible.filter((key) => !owned.has(key));
  if (toAward.length === 0) return [];

  const newlyAwarded: BadgeKey[] = [];

  for (const key of toAward) {
    const { error } = await admin
      .from("user_badges")
      .insert({ user_id: userId, badge_key: key });

    if (!error) {
      newlyAwarded.push(key);
      const badge = badgeMap[key];
      await createNotification({
        recipientId: userId,
        actorId: null,
        type: "badge",
        title: `Badge Unlocked: ${badge.label}`,
        message: badge.description,
        link: "/challenges",
      });
    }
  }

  return newlyAwarded;
}

/**
 * Full post-log pipeline called whenever a user logs questions from a post,
 * POTD solve, or quick manual log.
 */
export async function syncAfterQuestionActivity(params: {
  userId: string;
  activityDate: string;
  activityDelta: number;
  todayStr?: string;
}): Promise<{
  newlyCompletedChallenges: Array<{ title: string; points: number }>;
  newlyAwardedBadges: BadgeKey[];
}> {
  await recordDailyActivity(
    params.userId,
    params.activityDate,
    params.activityDelta,
    params.todayStr
  );
  await recalculateTotalQuestions(params.userId);
  await syncPersonalGoalProgress(params.userId, params.todayStr ?? params.activityDate);
  const newlyCompletedChallenges = await evaluateAndAwardChallenges(
    params.userId,
    params.activityDate
  );
  const newlyAwardedBadges = await evaluateAndAwardBadges(params.userId);

  return { newlyCompletedChallenges, newlyAwardedBadges };
}

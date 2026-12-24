import type { BadgeKey, Difficulty } from "@/config/site";

export type UserRole = "member" | "admin";
export type GoalPeriodType = "daily" | "weekly" | "monthly" | "custom";
export type QuestionLogSource = "post" | "potd" | "manual";
export type NotificationType =
  | "like"
  | "comment"
  | "follow"
  | "potd"
  | "challenge"
  | "pdf"
  | "reward"
  | "badge";

export interface Profile {
  id: string;
  username: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  bio: string;
  role: UserRole;
  github_url: string;
  leetcode_url: string;
  linkedin_url: string;
  reward_points: number;
  total_questions_solved: number;
  total_active_days: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileSummary {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string | null;
  bio: string;
  role: UserRole;
  reward_points: number;
  total_questions_solved: number;
  total_active_days: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
}

export interface Post {
  id: string;
  user_id: string;
  content: string;
  image_url: string | null;
  image_path: string | null;
  code_snippet: string | null;
  code_language: string | null;
  hashtags: string[];
  questions_count: number;
  potd_id: string | null;
  activity_date: string;
  created_at: string;
  updated_at: string;
}

export interface PostCommentWithAuthor {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  author: Pick<Profile, "id" | "username" | "full_name" | "avatar_url" | "role">;
}

export interface PostWithAuthor extends Post {
  author: Pick<
    Profile,
    "id" | "username" | "full_name" | "avatar_url" | "role" | "current_streak"
  >;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  bookmarked_by_me: boolean;
  comments?: PostCommentWithAuthor[];
  potd_title?: string | null;
}

export interface DailyActivity {
  id: string;
  user_id: string;
  activity_date: string;
  count: number;
}

export interface Potd {
  id: string;
  title: string;
  description: string;
  problem_url: string;
  difficulty: Difficulty;
  topic_tags: string[];
  potd_date: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PotdWithStats extends Potd {
  solve_count: number;
  solved_by_me: boolean;
  solvers: Array<Pick<Profile, "id" | "username" | "full_name" | "avatar_url">>;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  reward_note: string;
  target_questions: number;
  reward_points: number;
  start_date: string;
  end_date: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChallengeParticipantSummary {
  user_id: string;
  questions_completed: number;
  is_completed: boolean;
  points_awarded: boolean;
  completed_at: string | null;
  profile: Pick<Profile, "id" | "username" | "full_name" | "avatar_url" | "role">;
}

export interface ChallengeWithStats extends Challenge {
  my_progress: number;
  my_completed: boolean;
  my_points_awarded: boolean;
  completed_count: number;
  completers: Array<
    Pick<Profile, "id" | "username" | "full_name" | "avatar_url"> & {
      completed_at: string | null;
    }
  >;
  participants?: ChallengeParticipantSummary[];
}

export interface QuestionLog {
  id: string;
  user_id: string;
  count: number;
  source: QuestionLogSource;
  source_id: string | null;
  problem_title: string;
  problem_url: string;
  logged_date: string;
  created_at: string;
}

export interface PersonalGoal {
  id: string;
  user_id: string;
  title: string;
  period_type: GoalPeriodType;
  target_count: number;
  current_count: number;
  start_date: string;
  end_date: string;
  created_at: string;
  updated_at: string;
}

export interface PdfResource {
  id: string;
  user_id: string;
  title: string;
  description: string;
  file_url: string;
  file_path: string;
  file_size: number;
  tags: string[];
  created_at: string;
}

export interface PdfWithAuthor extends PdfResource {
  author: Pick<Profile, "id" | "username" | "full_name" | "avatar_url" | "role">;
  bookmarked_by_me: boolean;
}

export interface UserBadge {
  id: string;
  user_id: string;
  badge_key: BadgeKey;
  earned_at: string;
}

export interface NotificationWithActor {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
  actor: Pick<Profile, "id" | "username" | "full_name" | "avatar_url"> | null;
}

export interface AdminMemberActivity {
  profile: Profile;
  active_today: boolean;
  posts_today: number;
  potds_today: number;
  questions_today: number;
  pdfs_today: number;
}

export interface ActionResult<T = undefined> {
  success: boolean;
  error?: string;
  data?: T;
  message?: string;
}

export type BadgeKey =
  | "first_step"
  | "streak_7"
  | "streak_30"
  | "potd_solver"
  | "challenge_winner"
  | "questions_100"
  | "resource_sharer";

export interface BadgeDefinition {
  key: BadgeKey;
  label: string;
  description: string;
  requirement: string;
  icon:
    | "footprints"
    | "flame"
    | "zap"
    | "code"
    | "trophy"
    | "target"
    | "book";
  color: string;
  bgColor: string;
}

export const siteConfig = {
  name: "SkillFeed",
  shortName: "SF",
  tagline: "Code daily. Stay accountable. Grow together.",
  description:
    "A social coding and daily accountability platform for friends to share progress, solve Program of the Day, complete challenges, and share study PDFs.",
  copyright: "SkillFeed",
  logoIcon: "terminal" as const,

  storage: {
    postImagesBucket: "post-images",
    sharedPdfsBucket: "shared-pdfs",
    postImageMaxBytes: 3 * 1024 * 1024, // 3MB
    postImageMaxMB: 3,
    avatarMaxBytes: 2 * 1024 * 1024, // 2MB
    avatarMaxMB: 2,
    pdfMaxBytes: 10 * 1024 * 1024, // 10MB
    pdfMaxMB: 10,
  },

  codeLanguages: [
    { value: "cpp", label: "C++", prism: "cpp" },
    { value: "python", label: "Python", prism: "python" },
    { value: "java", label: "Java", prism: "java" },
    { value: "javascript", label: "JavaScript", prism: "javascript" },
    { value: "typescript", label: "TypeScript", prism: "typescript" },
    { value: "sql", label: "SQL", prism: "sql" },
    { value: "go", label: "Go", prism: "go" },
  ] as const,

  difficulties: ["Easy", "Medium", "Hard"] as const,

  suggestedHashtags: [
    "DSA",
    "POTD",
    "WebDev",
    "Project",
    "SystemDesign",
    "LeetCode",
    "Backend",
    "Frontend",
  ] as const,

  pdfTags: [
    "DSA",
    "Notes",
    "Interview",
    "CheatSheet",
    "SystemDesign",
    "DBMS",
    "OS",
    "WebDev",
    "SQL",
    "Other",
  ] as const,

  badges: [
    {
      key: "first_step",
      label: "First Step",
      description: "Published your very first progress update.",
      requirement: "1+ post",
      icon: "footprints",
      color: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-500/12 border-emerald-500/25",
    },
    {
      key: "streak_7",
      label: "7-Day Streak",
      description: "Stayed consistent for 7 consecutive active days.",
      requirement: "7-day streak",
      icon: "flame",
      color: "text-orange-600 dark:text-orange-400",
      bgColor: "bg-orange-500/12 border-orange-500/25",
    },
    {
      key: "streak_30",
      label: "30-Day Unstoppable",
      description: "Maintained an incredible 30-day coding streak.",
      requirement: "30-day streak",
      icon: "zap",
      color: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-500/12 border-amber-500/25",
    },
    {
      key: "potd_solver",
      label: "POTD Solver",
      description: "Solved 5 or more Programs of the Day.",
      requirement: "5+ POTDs",
      icon: "code",
      color: "text-sky-600 dark:text-sky-400",
      bgColor: "bg-sky-500/12 border-sky-500/25",
    },
    {
      key: "challenge_winner",
      label: "Challenge Winner",
      description: "Completed an Admin Challenge before the deadline.",
      requirement: "1+ challenge",
      icon: "trophy",
      color: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-500/12 border-purple-500/25",
    },
    {
      key: "questions_100",
      label: "100 Questions Club",
      description: "Logged 100 or more solved coding questions.",
      requirement: "100+ questions",
      icon: "target",
      color: "text-rose-600 dark:text-rose-400",
      bgColor: "bg-rose-500/12 border-rose-500/25",
    },
    {
      key: "resource_sharer",
      label: "Resource Sharer",
      description: "Shared 3 or more helpful PDFs with the group.",
      requirement: "3+ PDFs",
      icon: "book",
      color: "text-indigo-600 dark:text-indigo-400",
      bgColor: "bg-indigo-500/12 border-indigo-500/25",
    },
  ] satisfies BadgeDefinition[],
} as const;

export type CodeLanguage = (typeof siteConfig.codeLanguages)[number]["value"];
export type Difficulty = (typeof siteConfig.difficulties)[number];

export const badgeMap: Record<BadgeKey, BadgeDefinition> = siteConfig.badges.reduce(
  (acc, badge) => {
    acc[badge.key] = badge;
    return acc;
  },
  {} as Record<BadgeKey, BadgeDefinition>
);

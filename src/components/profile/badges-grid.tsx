import {
  Footprints,
  Flame,
  Zap,
  Code2,
  Trophy,
  Target,
  BookOpen,
  Lock,
} from "lucide-react";
import { siteConfig, type BadgeDefinition } from "@/config/site";
import { cn } from "@/lib/utils";
import type { UserBadge } from "@/types/database";

function BadgeIcon({
  icon,
  className,
}: {
  icon: BadgeDefinition["icon"];
  className?: string;
}) {
  switch (icon) {
    case "footprints":
      return <Footprints className={className} />;
    case "flame":
      return <Flame className={className} />;
    case "zap":
      return <Zap className={className} />;
    case "code":
      return <Code2 className={className} />;
    case "trophy":
      return <Trophy className={className} />;
    case "target":
      return <Target className={className} />;
    case "book":
      return <BookOpen className={className} />;
  }
}

export function BadgesGrid({
  earnedBadges,
}: {
  earnedBadges: UserBadge[];
}) {
  const earnedSet = new Set(earnedBadges.map((b) => b.badge_key));

  return (
    <div className="sf-card p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-text">Badges & Achievements</h3>
        <span className="text-xs font-semibold text-primary tabular-nums">
          {earnedBadges.length} / {siteConfig.badges.length} unlocked
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {siteConfig.badges.map((badge) => {
          const unlocked = earnedSet.has(badge.key);
          return (
            <div
              key={badge.key}
              className={cn(
                "rounded-xl border p-3 flex flex-col gap-1.5 transition-all",
                unlocked
                  ? badge.bgColor
                  : "border-border-subtle bg-surface-muted/50 opacity-60"
              )}
              title={badge.description}
            >
              <div className="flex items-center justify-between">
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg",
                    unlocked
                      ? "bg-surface/80"
                      : "bg-surface text-text-muted"
                  )}
                >
                  <BadgeIcon
                    icon={badge.icon}
                    className={cn("h-4 w-4", unlocked ? badge.color : "text-text-muted")}
                  />
                </div>
                {!unlocked && <Lock className="h-3.5 w-3.5 text-text-muted" />}
              </div>
              <p className="text-xs font-bold text-text leading-tight">
                {badge.label}
              </p>
              <p className="text-[10px] text-text-secondary leading-snug">
                {unlocked ? badge.description : `Unlock: ${badge.requirement}`}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

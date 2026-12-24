import { cn } from "@/lib/utils";
import { ShieldCheck, Flame } from "lucide-react";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "default" | "primary" | "success" | "warning" | "danger" | "outline";
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-surface-muted text-text-secondary border-border",
  primary: "bg-primary-soft text-primary border-primary/20",
  success: "bg-success-soft text-success border-success/25",
  warning: "bg-warning-soft text-warning border-warning/25",
  danger: "bg-danger-soft text-danger border-danger/25",
  outline: "bg-transparent text-text-secondary border-border",
};

export function Pill({ children, variant = "default", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap",
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function AdminBadge({ className }: { className?: string }) {
  return (
    <Pill variant="primary" className={cn("font-semibold", className)}>
      <ShieldCheck className="h-3 w-3" />
      Admin
    </Pill>
  );
}

export function StreakPill({
  streak,
  className,
}: {
  streak: number;
  className?: string;
}) {
  if (streak <= 0) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-orange-500/25 bg-streak-soft px-2 py-0.5 text-[11px] font-semibold text-streak whitespace-nowrap",
        className
      )}
      title={`${streak}-day active streak`}
    >
      <Flame className="h-3 w-3 fill-current" />
      {streak}d
    </span>
  );
}

export function DifficultyPill({
  difficulty,
}: {
  difficulty: "Easy" | "Medium" | "Hard";
}) {
  const variant =
    difficulty === "Easy"
      ? "success"
      : difficulty === "Medium"
        ? "warning"
        : "danger";
  return <Pill variant={variant}>{difficulty}</Pill>;
}

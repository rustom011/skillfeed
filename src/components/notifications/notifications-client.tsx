"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Heart,
  MessageCircle,
  UserPlus,
  Code2,
  Target,
  FileText,
  Trophy,
  Award,
  CheckCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/actions/notifications";
import { useToast } from "@/components/providers/toast-provider";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { NotificationType, NotificationWithActor } from "@/types/database";

function TypeIcon({ type }: { type: NotificationType }) {
  const iconMap: Record<NotificationType, React.ReactNode> = {
    like: <Heart className="h-4 w-4 text-rose-500 fill-rose-500/20" />,
    comment: <MessageCircle className="h-4 w-4 text-primary" />,
    follow: <UserPlus className="h-4 w-4 text-sky-500" />,
    potd: <Code2 className="h-4 w-4 text-emerald-500" />,
    challenge: <Target className="h-4 w-4 text-purple-500" />,
    pdf: <FileText className="h-4 w-4 text-indigo-500" />,
    reward: <Trophy className="h-4 w-4 text-amber-500" />,
    badge: <Award className="h-4 w-4 text-orange-500" />,
  };
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted border border-border-subtle">
      {iconMap[type]}
    </div>
  );
}

export function NotificationsClient({
  initialItems,
}: {
  initialItems: NotificationWithActor[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [items, setItems] = useState(initialItems);
  const [busy, setBusy] = useState(false);

  const unreadCount = items.filter((i) => !i.is_read).length;

  const handleMarkAll = async () => {
    setBusy(true);
    try {
      await markAllNotificationsReadAction();
      setItems((prev) => prev.map((i) => ({ ...i, is_read: true })));
      toast({ title: "All notifications marked as read", variant: "success" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleClick = async (item: NotificationWithActor) => {
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, is_read: true } : i))
      );
      await markNotificationReadAction(item.id);
      router.refresh();
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="sf-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text flex items-center gap-2">
            <Bell className="h-6 w-6 text-primary" />
            Notifications
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {unreadCount > 0
              ? `You have ${unreadCount} unread update${unreadCount === 1 ? "" : "s"}.`
              : "You are completely caught up!"}
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            loading={busy}
            onClick={handleMarkAll}
          >
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications yet"
          description="Likes, comments, follows, new POTDs, challenges, PDFs, rewards, and unlocked badges will show up here."
        />
      ) : (
        <div className="sf-card divide-y divide-border-subtle overflow-hidden">
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.link || "/"}
              onClick={() => handleClick(item)}
              className={cn(
                "flex items-start gap-3.5 p-4 hover:bg-surface-hover transition-colors",
                !item.is_read && "bg-primary-soft/45"
              )}
            >
              <TypeIcon type={item.type} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-text leading-snug">
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-text-secondary">
                  {item.message}
                </p>
                <p className="mt-1 text-[11px] text-text-muted">
                  {formatRelativeTime(item.created_at)}
                </p>
              </div>
              {!item.is_read && (
                <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

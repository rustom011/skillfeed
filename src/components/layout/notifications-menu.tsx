"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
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
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/actions/notifications";
import { formatRelativeTime, cn } from "@/lib/utils";
import type { NotificationType, NotificationWithActor } from "@/types/database";

function NotificationIcon({ type }: { type: NotificationType }) {
  const map: Record<NotificationType, React.ReactNode> = {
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
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted border border-border-subtle">
      {map[type]}
    </div>
  );
}

export function NotificationsMenu({
  initialUnread,
}: {
  initialUnread: number;
}) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(initialUnread);
  const [prevInitialUnread, setPrevInitialUnread] = useState(initialUnread);
  const [items, setItems] = useState<NotificationWithActor[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  if (initialUnread !== prevInitialUnread) {
    setPrevInitialUnread(initialUnread);
    setUnread(initialUnread);
  }

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", onClickOutside);
    }
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUnread(data.unreadCount ?? 0);
        setItems(data.notifications ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void fetchNotifications();
    }
  };

  const handleReadOne = async (item: NotificationWithActor) => {
    setOpen(false);
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      setUnread((u) => Math.max(0, u - 1));
      await markNotificationReadAction(item.id);
    }
  };

  const handleMarkAll = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    await markAllNotificationsReadAction();
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
        aria-label="Notifications"
        title="Notifications"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white ring-2 ring-surface">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="animate-sf-in absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border bg-surface overflow-hidden z-[70]"
          style={{ boxShadow: "var(--shadow-pop)" }}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="text-sm font-bold text-text">Notifications</span>
            {unread > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-border-subtle">
            {loading && items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-text-muted">
                Loading notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-text-muted">
                You are all caught up!
              </div>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  href={item.link || "/"}
                  onClick={() => handleReadOne(item)}
                  className={cn(
                    "flex items-start gap-3 px-4 py-3 hover:bg-surface-hover transition-colors",
                    !item.is_read && "bg-primary-soft/45"
                  )}
                >
                  <NotificationIcon type={item.type} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-text leading-snug">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-text-secondary line-clamp-2">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[10px] text-text-muted">
                      {formatRelativeTime(item.created_at)}
                    </p>
                  </div>
                  {!item.is_read && (
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                  )}
                </Link>
              ))
            )}
          </div>

          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-border px-4 py-2.5 text-center text-xs font-semibold text-primary hover:bg-surface-hover transition-colors"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}

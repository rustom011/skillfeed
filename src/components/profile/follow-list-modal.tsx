"use client";

import { useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { Avatar } from "@/components/ui/avatar";
import { AdminBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toggleFollowAction } from "@/actions/social";
import { useToast } from "@/components/providers/toast-provider";
import type { ProfileSummary } from "@/types/database";

export function FollowListModal({
  open,
  onClose,
  title,
  users,
  viewerId,
  initialFollowingIds,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  users: ProfileSummary[];
  viewerId: string;
  initialFollowingIds: string[];
}) {
  const { toast } = useToast();
  const [followingSet, setFollowingSet] = useState<Set<string>>(
    new Set(initialFollowingIds)
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleToggle = async (targetId: string) => {
    setBusyId(targetId);
    try {
      const res = await toggleFollowAction(targetId);
      if (!res.success || !res.data) {
        toast({ title: res.error ?? "Action failed.", variant: "error" });
        return;
      }
      setFollowingSet((prev) => {
        const next = new Set(prev);
        if (res.data?.following) next.add(targetId);
        else next.delete(targetId);
        return next;
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="sm">
      {users.length === 0 ? (
        <p className="py-8 text-center text-sm text-text-muted">
          Nobody here yet.
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {users.map((u) => {
            const isFollowing = followingSet.has(u.id);
            const isMe = u.id === viewerId;
            return (
              <li key={u.id} className="flex items-center justify-between gap-3 py-3">
                <Link
                  href={`/profile/${u.username}`}
                  onClick={onClose}
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <Avatar src={u.avatar_url} name={u.full_name} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-text truncate">
                        {u.full_name}
                      </p>
                      {u.role === "admin" && <AdminBadge className="scale-90" />}
                    </div>
                    <p className="text-xs text-text-muted truncate">
                      @{u.username} • {u.current_streak}d streak
                    </p>
                  </div>
                </Link>
                {!isMe && (
                  <Button
                    size="sm"
                    variant={isFollowing ? "secondary" : "outline"}
                    loading={busyId === u.id}
                    onClick={() => handleToggle(u.id)}
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

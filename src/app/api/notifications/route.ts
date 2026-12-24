import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getNotificationsForUser,
  getUnreadNotificationCount,
} from "@/lib/queries";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ unreadCount: 0, notifications: [] }, { status: 401 });
    }

    const [unreadCount, notifications] = await Promise.all([
      getUnreadNotificationCount(user.id),
      getNotificationsForUser(user.id, 12),
    ]);

    return NextResponse.json({ unreadCount, notifications });
  } catch {
    return NextResponse.json({ unreadCount: 0, notifications: [] }, { status: 500 });
  }
}

import { requirePageContext, getNotificationsForUser } from "@/lib/queries";
import { NotificationsClient } from "@/components/notifications/notifications-client";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const ctx = await requirePageContext();
  if (!ctx) return null;

  const items = await getNotificationsForUser(ctx.user.id, 60);

  return <NotificationsClient initialItems={items} />;
}

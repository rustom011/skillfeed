import { redirect } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, RefreshCw, LogOut } from "lucide-react";
import { getAuthState, getUnreadNotificationCount } from "@/lib/queries";
import { logoutAction } from "@/actions/auth";
import { Navbar } from "@/components/layout/navbar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hasEnv =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!hasEnv) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-bg">
        <div className="sf-card max-w-lg w-full p-6 space-y-4">
          <BrandLogo showTagline size="lg" />
          <h1 className="text-lg font-bold text-text">
            Supabase environment variables needed
          </h1>
          <p className="text-sm text-text-secondary leading-relaxed">
            Copy <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs">.env.example</code>{" "}
            to <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs">.env.local</code>{" "}
            and add your Supabase URL, anon key, service role key, and{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs">ADMIN_EMAIL</code>.
            See <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs">DEPLOYMENT.md</code>{" "}
            for the quick 5-minute setup guide.
          </p>
        </div>
      </div>
    );
  }

  const state = await getAuthState();
  if (!state.user) {
    redirect("/login");
  }

  if (!state.profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-bg">
        <div className="sf-card max-w-lg w-full p-6 space-y-4">
          <BrandLogo showTagline size="lg" />
          <div className="flex items-start gap-3 rounded-xl border border-warning/35 bg-warning-soft p-3.5">
            <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <h1 className="text-sm font-bold text-text">
                Signed in, but your profile could not be loaded
              </h1>
              <p className="text-xs text-text-secondary leading-relaxed">
                This usually means{" "}
                <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px]">
                  supabase/schema.sql
                </code>{" "}
                has not been run in your Supabase SQL Editor yet, or{" "}
                <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px]">
                  SUPABASE_SERVICE_ROLE_KEY
                </code>{" "}
                in{" "}
                <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px]">
                  .env.local
                </code>{" "}
                is invalid.
              </p>
              {state.profileError && (
                <p className="mt-2 rounded-lg bg-surface/80 border border-border px-2.5 py-1.5 font-mono text-[11px] text-danger break-words">
                  {state.profileError}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link href="/">
              <Button variant="primary" size="md">
                <RefreshCw className="h-4 w-4" />
                Try Again
              </Button>
            </Link>
            <form action={logoutAction}>
              <Button type="submit" variant="secondary" size="md">
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = await getUnreadNotificationCount(state.user.id);

  return (
    <div className="min-h-screen flex flex-col bg-bg">
      <Navbar profile={state.profile} unreadNotifications={unreadCount} />
      <main className="flex-1 w-full max-w-[1320px] mx-auto px-3 sm:px-4 py-4 sm:py-5 pb-24 md:pb-8">
        {children}
      </main>
      <MobileBottomNav />
    </div>
  );
}

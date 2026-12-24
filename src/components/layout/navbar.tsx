"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Code2,
  Target,
  FileText,
  Trophy,
  Bookmark,
  ShieldCheck,
  User,
  LogOut,
  ChevronDown,
  Search,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { SearchBar } from "@/components/layout/search-bar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { Avatar } from "@/components/ui/avatar";
import { logoutAction } from "@/actions/auth";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

export function Navbar({
  profile,
  unreadNotifications,
}: {
  profile: Profile;
  unreadNotifications: number;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [menuOpen]);

  const navItems = [
    { href: "/", label: "Feed", icon: Home },
    { href: "/potd", label: "POTD", icon: Code2 },
    { href: "/challenges", label: "Challenges", icon: Target },
    { href: "/pdfs", label: "PDFs", icon: FileText },
    { href: "/leaderboard", label: "Ranks", icon: Trophy },
    { href: "/saved", label: "Saved", icon: Bookmark },
    ...(profile.role === "admin"
      ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-50 h-14 border-b border-border bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-3 px-3 sm:px-4">
        {/* Left: Logo + Search */}
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo size="sm" />
          <SearchBar className="hidden sm:block w-52 lg:w-64" />
        </div>

        {/* Center: Desktop Nav Icons */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center h-full gap-0.5 lg:gap-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center px-2.5 lg:px-3.5 text-[11px] font-medium transition-colors",
                  active
                    ? "text-text"
                    : "text-text-muted hover:text-text"
                )}
              >
                <Icon
                  className={cn(
                    "h-[19px] w-[19px] mb-0.5",
                    active && "text-primary"
                  )}
                  strokeWidth={active ? 2.3 : 1.9}
                />
                <span className="leading-none">{item.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-1 right-1 h-[2.5px] rounded-t-full bg-primary" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right: Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <Link
            href="/search"
            className="sm:hidden flex h-9 w-9 items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover hover:text-text transition-colors"
            aria-label="Search"
          >
            <Search className="h-[18px] w-[18px]" />
          </Link>
          <NotificationsMenu initialUnread={unreadNotifications} />
          <ThemeToggle />

          {/* Profile dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-1.5 rounded-full p-1 pr-2 hover:bg-surface-hover transition-colors cursor-pointer"
              aria-label="Open profile menu"
            >
              <Avatar
                src={profile.avatar_url}
                name={profile.full_name}
                size="sm"
              />
              <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-text-muted" />
            </button>

            {menuOpen && (
              <div
                className="animate-sf-in absolute right-0 mt-2 w-60 rounded-2xl border border-border bg-surface overflow-hidden z-[70]"
                style={{ boxShadow: "var(--shadow-pop)" }}
              >
                <div className="px-4 py-3 border-b border-border flex items-center gap-3">
                  <Avatar
                    src={profile.avatar_url}
                    name={profile.full_name}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text truncate">
                      {profile.full_name}
                    </p>
                    <p className="text-xs text-text-muted truncate">
                      @{profile.username}
                    </p>
                  </div>
                </div>
                <div className="p-1.5">
                  <Link
                    href={`/profile/${profile.username}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-text hover:bg-surface-hover transition-colors"
                  >
                    <User className="h-4 w-4 text-text-muted" />
                    My Profile
                  </Link>
                  <Link
                    href="/saved"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-text hover:bg-surface-hover transition-colors"
                  >
                    <Bookmark className="h-4 w-4 text-text-muted" />
                    Saved Items
                  </Link>
                  {profile.role === "admin" && (
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-primary font-medium hover:bg-primary-soft transition-colors"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Admin Panel
                    </Link>
                  )}
                </div>
                <div className="p-1.5 border-t border-border">
                  <form action={logoutAction}>
                    <button
                      type="submit"
                      className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger-soft transition-colors cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Code2, Target, FileText, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Feed", icon: Home },
  { href: "/potd", label: "POTD", icon: Code2 },
  { href: "/challenges", label: "Goals", icon: Target },
  { href: "/pdfs", label: "PDFs", icon: FileText },
  { href: "/leaderboard", label: "Ranks", icon: Trophy },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 h-16 border-t border-border bg-surface/95 backdrop-blur-md flex items-center justify-around px-1 pb-safe"
    >
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors",
              active ? "text-primary" : "text-text-muted"
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

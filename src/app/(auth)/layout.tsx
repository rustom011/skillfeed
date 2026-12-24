import { Flame, Code2, Trophy, FileText } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { siteConfig } from "@/config/site";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-bg flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 max-w-6xl w-full mx-auto">
        <BrandLogo href="/login" size="md" />
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="w-full max-w-5xl grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          {/* Left marketing panel */}
          <div className="hidden lg:block space-y-6">
            <div>
              <h1 className="text-4xl font-extrabold tracking-tight text-text leading-tight">
                {siteConfig.tagline}
              </h1>
              <p className="mt-3 text-base text-text-secondary leading-relaxed">
                {siteConfig.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="sf-card p-4 space-y-1.5">
                <Flame className="h-5 w-5 text-streak" />
                <p className="text-sm font-bold text-text">Daily Streaks</p>
                <p className="text-xs text-text-secondary">
                  GitHub-style heatmap & streak warnings keep you consistent.
                </p>
              </div>
              <div className="sf-card p-4 space-y-1.5">
                <Code2 className="h-5 w-5 text-primary" />
                <p className="text-sm font-bold text-text">Daily POTD</p>
                <p className="text-xs text-text-secondary">
                  Solve today&apos;s curated problem and share your code snippet.
                </p>
              </div>
              <div className="sf-card p-4 space-y-1.5">
                <Trophy className="h-5 w-5 text-amber-500" />
                <p className="text-sm font-bold text-text">Point Challenges</p>
                <p className="text-xs text-text-secondary">
                  Earn automatic reward points and badges for hitting targets.
                </p>
              </div>
              <div className="sf-card p-4 space-y-1.5">
                <FileText className="h-5 w-5 text-indigo-500" />
                <p className="text-sm font-bold text-text">PDF Resource Hub</p>
                <p className="text-xs text-text-secondary">
                  Share DSA notes, interview sheets, and bookmarks with friends.
                </p>
              </div>
            </div>
          </div>

          {/* Right auth card */}
          <div className="w-full max-w-md mx-auto lg:ml-auto">{children}</div>
        </div>
      </div>
    </div>
  );
}

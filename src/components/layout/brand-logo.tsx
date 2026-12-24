import Link from "next/link";
import { Terminal } from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

export function BrandLogo({
  href = "/",
  showTagline = false,
  size = "md",
  className,
}: {
  href?: string;
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const boxSize =
    size === "lg" ? "h-11 w-11 rounded-xl" : size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-lg";
  const iconSize = size === "lg" ? "h-6 w-6" : "h-5 w-5";
  const textSize = size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-lg";

  const content = (
    <div className={cn("inline-flex items-center gap-2.5 shrink-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center bg-primary text-primary-foreground shadow-sm",
          boxSize
        )}
      >
        <Terminal className={iconSize} strokeWidth={2.4} />
      </div>
      <div className="leading-tight">
        <span className={cn("font-extrabold tracking-tight text-text", textSize)}>
          {siteConfig.name}
        </span>
        {showTagline && (
          <p className="text-xs text-text-secondary font-normal">
            {siteConfig.tagline}
          </p>
        )}
      </div>
    </div>
  );

  if (!href) return content;
  return (
    <Link href={href} className="inline-flex items-center focus:outline-none">
      {content}
    </Link>
  );
}

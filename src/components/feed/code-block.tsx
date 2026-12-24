"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import {
  oneDark,
  oneLight,
} from "react-syntax-highlighter/dist/esm/styles/prism";
import { Check, Copy, Code2 } from "lucide-react";
import { siteConfig } from "@/config/site";

export function CodeBlock({
  code,
  language,
}: {
  code: string;
  language?: string | null;
}) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const langObj = siteConfig.codeLanguages.find(
    (l) => l.value === (language || "").toLowerCase()
  );
  const displayLabel = langObj?.label ?? (language || "Code").toUpperCase();
  const prismLang = langObj?.prism ?? "text";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API fallback
      const el = document.createElement("textarea");
      el.value = code;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface-muted">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-border bg-surface">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary font-mono">
          <Code2 className="h-3.5 w-3.5 text-primary" />
          {displayLabel}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium text-text-secondary hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-success" />
              <span className="text-success">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy Code
            </>
          )}
        </button>
      </div>
      <div className="max-h-[420px] overflow-auto text-[12.5px]">
        <SyntaxHighlighter
          language={prismLang}
          style={isDark ? oneDark : oneLight}
          customStyle={{
            margin: 0,
            padding: "0.9rem 1rem",
            background: "transparent",
            fontSize: "12.5px",
            lineHeight: "1.55",
            fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
          }}
          codeTagProps={{
            style: {
              fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
            },
          }}
          showLineNumbers={code.split("\n").length > 3}
          lineNumberStyle={{
            minWidth: "2em",
            paddingRight: "0.9em",
            opacity: 0.45,
          }}
          wrapLongLines={false}
        >
          {code}
        </SyntaxHighlighter>
      </div>
    </div>
  );
}

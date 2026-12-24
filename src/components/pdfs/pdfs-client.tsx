"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Upload,
  Search,
  LayoutGrid,
  List,
  Eye,
  Download,
  Bookmark,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PdfUploadModal } from "@/components/pdfs/pdf-upload-modal";
import { PdfViewerModal } from "@/components/pdfs/pdf-viewer-modal";
import { useToast } from "@/components/providers/toast-provider";
import { deletePdfAction } from "@/actions/pdfs";
import { toggleBookmarkPdfAction } from "@/actions/social";
import { cn, formatBytes, formatRelativeTime } from "@/lib/utils";
import type { PdfWithAuthor, Profile } from "@/types/database";

export function PdfsClient({
  profile,
  initialPdfs,
  showHeader = true,
  allowUpload = true,
}: {
  profile: Profile;
  initialPdfs: PdfWithAuthor[];
  showHeader?: boolean;
  allowUpload?: boolean;
}) {
  const { toast } = useToast();
  const [pdfs, setPdfs] = useState<PdfWithAuthor[]>(initialPdfs);
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string>("All");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewingPdf, setViewingPdf] = useState<PdfWithAuthor | null>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const p of pdfs) {
      for (const t of p.tags) set.add(t);
    }
    return ["All", ...Array.from(set).sort()];
  }, [pdfs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pdfs.filter((pdf) => {
      const matchesTag =
        selectedTag === "All" ||
        pdf.tags.some((t) => t.toLowerCase() === selectedTag.toLowerCase());
      const matchesQuery =
        !q ||
        pdf.title.toLowerCase().includes(q) ||
        pdf.description.toLowerCase().includes(q) ||
        pdf.author.full_name.toLowerCase().includes(q) ||
        pdf.tags.some((t) => t.toLowerCase().includes(q));
      return matchesTag && matchesQuery;
    });
  }, [pdfs, query, selectedTag]);

  const handleBookmark = async (pdf: PdfWithAuthor) => {
    const prev = pdf.bookmarked_by_me;
    setPdfs((list) =>
      list.map((p) => (p.id === pdf.id ? { ...p, bookmarked_by_me: !prev } : p))
    );
    const res = await toggleBookmarkPdfAction(pdf.id);
    if (!res.success || !res.data) {
      setPdfs((list) =>
        list.map((p) => (p.id === pdf.id ? { ...p, bookmarked_by_me: prev } : p))
      );
      toast({ title: res.error ?? "Failed to update bookmark.", variant: "error" });
      return;
    }
    toast({
      title: res.data.bookmarked ? "PDF saved to bookmarks" : "Removed from bookmarks",
      variant: "info",
    });
  };

  const handleDelete = async (pdf: PdfWithAuthor) => {
    if (!window.confirm(`Delete "${pdf.title}" permanently?`)) return;
    const res = await deletePdfAction(pdf.id);
    if (!res.success) {
      toast({ title: res.error ?? "Delete failed.", variant: "error" });
      return;
    }
    setPdfs((list) => list.filter((p) => p.id !== pdf.id));
    toast({ title: "PDF deleted", variant: "info" });
  };

  return (
    <div className="space-y-4">
      {showHeader && (
        <div className="sf-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-text flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              PDF Resource Hub
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              Share DSA sheets, lecture notes, cheat sheets, and interview prep PDFs with everyone.
            </p>
          </div>
          {allowUpload && (
            <Button onClick={() => setUploadOpen(true)}>
              <Upload className="h-4 w-4" />
              Upload PDF
            </Button>
          )}
        </div>
      )}

      {/* Search + tags + view toggle */}
      {pdfs.length > 0 && (
        <div className="sf-card p-3.5 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search PDFs by title, tag, or uploader..."
                className="sf-input pl-9"
              />
            </div>

            <div className="inline-flex rounded-lg border border-border bg-surface-muted p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={cn(
                  "rounded-md p-1.5 transition-colors cursor-pointer",
                  viewMode === "grid"
                    ? "bg-surface text-primary shadow-sm"
                    : "text-text-muted hover:text-text"
                )}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={cn(
                  "rounded-md p-1.5 transition-colors cursor-pointer",
                  viewMode === "list"
                    ? "bg-surface text-primary shadow-sm"
                    : "text-text-muted hover:text-text"
                )}
                aria-label="List view"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          {allTags.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(tag)}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                    selectedTag === tag
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-surface-muted text-text-secondary border-border hover:border-primary/40 hover:text-text"
                  )}
                >
                  {tag === "All" ? "All" : `#${tag}`}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title={pdfs.length === 0 ? "No PDFs shared yet" : "No matching PDFs"}
          description={
            pdfs.length === 0
              ? "Upload notes, cheat sheets, or interview guides to start building your group's library."
              : "Try adjusting your search or selected tag filter."
          }
          action={
            allowUpload && pdfs.length === 0 ? (
              <Button onClick={() => setUploadOpen(true)}>
                <Upload className="h-4 w-4" />
                Upload First PDF
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((pdf) => {
            const canDelete =
              pdf.user_id === profile.id || profile.role === "admin";
            return (
              <article
                key={pdf.id}
                className="sf-card p-4 flex flex-col gap-3 hover:border-primary/35 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-text leading-snug line-clamp-2">
                      {pdf.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-text-muted">
                      {formatBytes(pdf.file_size)} • {formatRelativeTime(pdf.created_at)}
                    </p>
                  </div>
                </div>

                {pdf.description && (
                  <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
                    {pdf.description}
                  </p>
                )}

                {pdf.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {pdf.tags.map((tag) => (
                      <Pill key={tag} variant="primary">
                        #{tag}
                      </Pill>
                    ))}
                  </div>
                )}

                <div className="mt-auto pt-3 border-t border-border-subtle flex items-center justify-between gap-2">
                  <Link
                    href={`/profile/${pdf.author.username}`}
                    className="text-[11px] text-text-secondary hover:text-primary truncate"
                  >
                    by <strong className="text-text">{pdf.author.full_name}</strong>
                  </Link>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewingPdf(pdf)}
                      className="rounded-lg p-1.5 text-text-secondary hover:bg-primary-soft hover:text-primary transition-colors cursor-pointer"
                      title="Preview PDF"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <a
                      href={`${pdf.file_url}?download=`}
                      download={`${pdf.title}.pdf`}
                      className="rounded-lg p-1.5 text-text-secondary hover:bg-surface-hover hover:text-text transition-colors"
                      title="Download PDF"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleBookmark(pdf)}
                      className={cn(
                        "rounded-lg p-1.5 transition-colors cursor-pointer",
                        pdf.bookmarked_by_me
                          ? "text-primary bg-primary-soft"
                          : "text-text-secondary hover:bg-surface-hover hover:text-text"
                      )}
                      title={pdf.bookmarked_by_me ? "Remove bookmark" : "Bookmark PDF"}
                    >
                      <Bookmark
                        className={cn("h-4 w-4", pdf.bookmarked_by_me && "fill-current")}
                      />
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(pdf)}
                        className="rounded-lg p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger transition-colors cursor-pointer"
                        title="Delete PDF"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="sf-card divide-y divide-border-subtle overflow-hidden">
          {filtered.map((pdf) => {
            const canDelete =
              pdf.user_id === profile.id || profile.role === "admin";
            return (
              <div
                key={pdf.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-text truncate">
                      {pdf.title}
                    </h3>
                    <p className="text-xs text-text-muted">
                      by{" "}
                      <Link
                        href={`/profile/${pdf.author.username}`}
                        className="text-text-secondary font-medium hover:text-primary"
                      >
                        {pdf.author.full_name}
                      </Link>{" "}
                      • {formatBytes(pdf.file_size)} • {formatRelativeTime(pdf.created_at)}
                    </p>
                    {pdf.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {pdf.tags.map((tag) => (
                          <Pill key={tag} variant="default">
                            #{tag}
                          </Pill>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setViewingPdf(pdf)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </Button>
                  <a
                    href={`${pdf.file_url}?download=`}
                    download={`${pdf.title}.pdf`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-surface-hover hover:text-text transition-colors"
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleBookmark(pdf)}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border transition-colors cursor-pointer",
                      pdf.bookmarked_by_me
                        ? "bg-primary-soft text-primary border-primary/30"
                        : "text-text-secondary hover:bg-surface-hover"
                    )}
                  >
                    <Bookmark
                      className={cn("h-4 w-4", pdf.bookmarked_by_me && "fill-current")}
                    />
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(pdf)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-muted hover:text-danger hover:bg-danger-soft transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {allowUpload && (
        <PdfUploadModal
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          profile={profile}
          onUploaded={(pdf) => setPdfs((prev) => [pdf, ...prev])}
        />
      )}

      <PdfViewerModal pdf={viewingPdf} onClose={() => setViewingPdf(null)} />
    </div>
  );
}

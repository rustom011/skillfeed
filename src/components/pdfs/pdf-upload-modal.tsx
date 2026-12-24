"use client";

import { useRef, useState } from "react";
import { UploadCloud, FileText, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/providers/toast-provider";
import { createClient } from "@/lib/supabase/client";
import { createPdfRecordAction } from "@/actions/pdfs";
import { badgeMap, siteConfig } from "@/config/site";
import { formatBytes } from "@/lib/utils";
import type { PdfWithAuthor, Profile } from "@/types/database";

export function PdfUploadModal({
  open,
  onClose,
  profile,
  onUploaded,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  onUploaded: (pdf: PdfWithAuthor) => void;
}) {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    if (picked.type !== "application/pdf" && !picked.name.toLowerCase().endsWith(".pdf")) {
      toast({ title: "Only PDF files are supported.", variant: "error" });
      return;
    }
    if (picked.size > siteConfig.storage.pdfMaxBytes) {
      toast({
        title: `PDF must be ${siteConfig.storage.pdfMaxMB}MB or smaller.`,
        variant: "error",
      });
      return;
    }
    setFile(picked);
    if (!title.trim()) {
      setTitle(picked.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " "));
    }
  };

  const toggleSuggestedTag = (tag: string) => {
    const parts = tags
      .split(/[\s,]+/)
      .map((t) => t.replace(/^#+/, "").trim())
      .filter(Boolean);
    if (parts.includes(tag)) {
      setTags(parts.filter((p) => p !== tag).join(", "));
    } else {
      setTags([...parts, tag].join(", "));
    }
  };

  const reset = () => {
    setTitle("");
    setDescription("");
    setTags("");
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast({ title: "Please choose a PDF file to upload.", variant: "error" });
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-60);
      const path = `${profile.id}/${Date.now()}-${safeName}`;

      const { error: uploadErr } = await supabase.storage
        .from(siteConfig.storage.sharedPdfsBucket)
        .upload(path, file, {
          contentType: "application/pdf",
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadErr) {
        toast({
          title: "PDF upload failed",
          description: uploadErr.message,
          variant: "error",
        });
        return;
      }

      const { data: pub } = supabase.storage
        .from(siteConfig.storage.sharedPdfsBucket)
        .getPublicUrl(path);

      const res = await createPdfRecordAction({
        title: title.trim(),
        description: description.trim(),
        file_url: pub.publicUrl,
        file_path: path,
        file_size: file.size,
        tags,
      });

      if (!res.success || !res.data) {
        toast({
          title: "Could not save PDF",
          description: res.error,
          variant: "error",
        });
        return;
      }

      toast({ title: "PDF shared with your friends!", variant: "success" });
      for (const bk of res.data.newlyAwardedBadges) {
        const badge = badgeMap[bk];
        toast({
          title: `Badge Unlocked: ${badge.label}`,
          description: badge.description,
          variant: "reward",
        });
      }

      onUploaded(res.data.pdf);
      reset();
      onClose();
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share a PDF Resource"
      description={`Upload notes, cheat sheets, or interview guides (max ${siteConfig.storage.pdfMaxMB}MB).`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div
          onClick={() => fileRef.current?.click()}
          className="cursor-pointer rounded-xl border-2 border-dashed border-border hover:border-primary bg-surface-muted/60 p-6 text-center transition-colors"
        >
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            className="hidden"
          />
          {file ? (
            <div className="flex items-center justify-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
                <FileText className="h-5 w-5" />
              </div>
              <div className="text-left min-w-0">
                <p className="text-sm font-semibold text-text truncate max-w-[260px]">
                  {file.name}
                </p>
                <p className="text-xs text-text-muted">{formatBytes(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFile(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="rounded-full p-1 text-text-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <UploadCloud className="h-8 w-8 mx-auto text-primary" />
              <p className="text-sm font-semibold text-text">
                Click to select a PDF file
              </p>
              <p className="text-xs text-text-muted">
                Maximum size {siteConfig.storage.pdfMaxMB}MB
              </p>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Title
          </label>
          <input
            type="text"
            required
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Dynamic Programming Cheat Sheet"
            className="sf-input"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Description (optional)
          </label>
          <textarea
            rows={2}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's inside this PDF?"
            className="sf-input resize-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Categories / Tags
          </label>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="DSA, Notes, Interview"
            className="sf-input"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {siteConfig.pdfTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleSuggestedTag(tag)}
                className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-text-secondary hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
              >
                #{tag}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={uploading} disabled={!file}>
            Upload & Share
          </Button>
        </div>
      </form>
    </Modal>
  );
}

"use client";

import { useRef, useState } from "react";
import {
  ImagePlus,
  Code2,
  Hash,
  X,
  Send,
  PlusCircle,
  Loader2,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/providers/toast-provider";
import { createClient } from "@/lib/supabase/client";
import { compressPostImage } from "@/lib/image-compression";
import { formatLocalDate } from "@/lib/dates";
import { createPostAction } from "@/actions/posts";
import { badgeMap, siteConfig } from "@/config/site";
import { formatBytes } from "@/lib/utils";
import type { PostWithAuthor, Profile } from "@/types/database";

export function PostComposer({
  profile,
  initialContent = "",
  potdId = null,
  potdLabel,
  placeholder = "Share what you learned, built, or solved today... Use #DSA #POTD #WebDev",
  onPosted,
  autoExpand = false,
}: {
  profile: Profile;
  initialContent?: string;
  potdId?: string | null;
  potdLabel?: string;
  placeholder?: string;
  onPosted?: (post: PostWithAuthor) => void;
  autoExpand?: boolean;
}) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [content, setContent] = useState(initialContent);
  const [questionsCount, setQuestionsCount] = useState<number>(0);
  const [showCodeEditor, setShowCodeEditor] = useState(false);
  const [codeSnippet, setCodeSnippet] = useState("");
  const [codeLanguage, setCodeLanguage] = useState<string>("cpp");
  const [showHashtags, setShowHashtags] = useState(autoExpand);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageNote, setImageNote] = useState<string>("");
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const originalSize = file.size;
      const compressed = await compressPostImage(file);
      setImageFile(compressed);
      setImagePreview(URL.createObjectURL(compressed));
      if (compressed.size < originalSize) {
        setImageNote(
          `Compressed ${formatBytes(originalSize)} → ${formatBytes(compressed.size)}`
        );
      } else {
        setImageNote(formatBytes(compressed.size));
      }
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not process image.",
        variant: "error",
      });
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    setImageNote("");
  };

  const appendHashtag = (tag: string) => {
    const token = `#${tag}`;
    if (content.includes(token)) return;
    setContent((prev) => (prev.trim() ? `${prev.trim()} ${token}` : `${token} `));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) {
      toast({ title: "Write something before posting.", variant: "error" });
      return;
    }

    setSubmitting(true);
    try {
      let imageUrl: string | null = null;
      let imagePath: string | null = null;

      if (imageFile) {
        const supabase = createClient();
        const ext =
          imageFile.type === "image/webp"
            ? "webp"
            : imageFile.type === "image/png"
              ? "png"
              : imageFile.type === "image/gif"
                ? "gif"
                : "jpg";
        const path = `${profile.id}/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from(siteConfig.storage.postImagesBucket)
          .upload(path, imageFile, {
            cacheControl: "3600",
            contentType: imageFile.type,
            upsert: false,
          });

        if (uploadError) {
          toast({
            title: "Image upload failed",
            description: uploadError.message,
            variant: "error",
          });
          return;
        }

        const { data: pub } = supabase.storage
          .from(siteConfig.storage.postImagesBucket)
          .getPublicUrl(path);
        imageUrl = pub.publicUrl;
        imagePath = path;
      }

      const res = await createPostAction({
        content: trimmed,
        image_url: imageUrl,
        image_path: imagePath,
        code_snippet: showCodeEditor ? codeSnippet : null,
        code_language: showCodeEditor ? codeLanguage : null,
        questions_count: questionsCount,
        potd_id: potdId,
        client_date: formatLocalDate(),
      });

      if (!res.success || !res.data) {
        toast({
          title: "Could not publish post",
          description: res.error,
          variant: "error",
        });
        return;
      }

      toast({ title: "Update posted!", variant: "success" });

      for (const ch of res.data.newlyCompletedChallenges) {
        toast({
          title: `Challenge Completed! +${ch.points} pts`,
          description: `You finished "${ch.title}"!`,
          variant: "reward",
        });
      }
      for (const bk of res.data.newlyAwardedBadges) {
        const badge = badgeMap[bk];
        toast({
          title: `Badge Unlocked: ${badge.label}`,
          description: badge.description,
          variant: "reward",
        });
      }

      setContent("");
      setQuestionsCount(0);
      setCodeSnippet("");
      setShowCodeEditor(false);
      clearImage();
      onPosted?.(res.data.post);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="sf-card p-4 space-y-3">
      {potdLabel && (
        <div className="inline-flex items-center gap-1.5 rounded-full bg-success-soft border border-success/25 px-3 py-1 text-xs font-medium text-success">
          Linked to POTD: {potdLabel} (+1 already logged)
        </div>
      )}

      <div className="flex items-start gap-3">
        <Avatar
          src={profile.avatar_url}
          name={profile.full_name}
          size="md"
          className="mt-0.5"
        />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={autoExpand || showCodeEditor || content.length > 100 ? 4 : 2}
          placeholder={placeholder}
          className="flex-1 resize-y rounded-xl bg-surface-muted border border-border px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary-soft transition-all"
        />
      </div>

      {/* Suggested hashtags */}
      {showHashtags && (
        <div className="flex flex-wrap items-center gap-1.5 pl-13">
          {siteConfig.suggestedHashtags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => appendHashtag(tag)}
              className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-text-secondary hover:border-primary/40 hover:text-primary hover:bg-primary-soft transition-colors cursor-pointer"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Image preview */}
      {imagePreview && (
        <div className="relative rounded-xl overflow-hidden border border-border bg-surface-muted">
          <img
            src={imagePreview}
            alt="Upload preview"
            className="max-h-72 w-full object-contain bg-black/5 dark:bg-black/30"
          />
          <button
            type="button"
            onClick={clearImage}
            className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black transition-colors cursor-pointer"
            aria-label="Remove image"
          >
            <X className="h-4 w-4" />
          </button>
          {imageNote && (
            <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
              {imageNote}
            </span>
          )}
        </div>
      )}

      {/* Optional code editor */}
      {showCodeEditor && (
        <div className="rounded-xl border border-border bg-surface-muted p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-primary" />
              <select
                value={codeLanguage}
                onChange={(e) => setCodeLanguage(e.target.value)}
                className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text focus:outline-none focus:border-primary"
                aria-label="Code language"
              >
                {siteConfig.codeLanguages.map((lang) => (
                  <option key={lang.value} value={lang.value}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowCodeEditor(false);
                setCodeSnippet("");
              }}
              className="text-xs text-text-muted hover:text-danger transition-colors cursor-pointer"
            >
              Remove code
            </button>
          </div>
          <textarea
            value={codeSnippet}
            onChange={(e) => setCodeSnippet(e.target.value)}
            rows={6}
            placeholder="Paste your code snippet or solution approach here..."
            className="w-full rounded-lg border border-border bg-surface p-2.5 font-mono text-xs text-text placeholder:text-text-muted focus:outline-none focus:border-primary resize-y"
            spellCheck={false}
          />
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle">
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={handleImagePick}
          />
          <button
            type="button"
            disabled={compressing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
            title={`Upload screenshot (max ${siteConfig.storage.postImageMaxMB}MB, auto-compressed)`}
          >
            {compressing ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            ) : (
              <ImagePlus className="h-4 w-4 text-sky-500" />
            )}
            <span className="hidden sm:inline">Photo</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCodeEditor((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              showCodeEditor
                ? "bg-primary-soft text-primary"
                : "text-text-secondary hover:bg-surface-hover hover:text-text"
            }`}
          >
            <Code2 className="h-4 w-4 text-emerald-500" />
            <span className="hidden sm:inline">Code</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHashtags((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              showHashtags
                ? "bg-primary-soft text-primary"
                : "text-text-secondary hover:bg-surface-hover hover:text-text"
            }`}
          >
            <Hash className="h-4 w-4 text-indigo-500" />
            <span className="hidden sm:inline">Tags</span>
          </button>

          <label
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-2 py-1 text-xs text-text-secondary"
            title="Optional: how many coding questions did you solve in this update?"
          >
            <PlusCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span className="hidden sm:inline text-[11px]">Solved:</span>
            <input
              type="number"
              min={0}
              max={500}
              value={questionsCount === 0 ? "" : questionsCount}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                setQuestionsCount(Number.isNaN(n) ? 0 : Math.max(0, Math.min(500, n)));
              }}
              placeholder="0"
              className="w-10 bg-transparent text-xs font-semibold text-text focus:outline-none text-center tabular-nums"
              aria-label="Number of coding questions solved"
            />
          </label>
        </div>

        <Button
          type="submit"
          size="md"
          loading={submitting}
          disabled={!content.trim() || compressing}
        >
          <Send className="h-3.5 w-3.5" />
          Post
        </Button>
      </div>
    </form>
  );
}

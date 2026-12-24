"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/providers/toast-provider";
import { createClient } from "@/lib/supabase/client";
import { compressAvatarImage } from "@/lib/image-compression";
import { updateProfileAction } from "@/actions/profile";
import { siteConfig } from "@/config/site";
import type { Profile } from "@/types/database";

export function EditProfileModal({
  open,
  onClose,
  profile,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  onUpdated: (updated: Profile) => void;
}) {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(profile.full_name);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [githubUrl, setGithubUrl] = useState(profile.github_url ?? "");
  const [leetcodeUrl, setLeetcodeUrl] = useState(profile.leetcode_url ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedin_url ?? "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const compressed = await compressAvatarImage(file);
      const supabase = createClient();
      const path = `${profile.id}/avatar-${Date.now()}.webp`;
      const { error } = await supabase.storage
        .from(siteConfig.storage.postImagesBucket)
        .upload(path, compressed, {
          contentType: compressed.type || "image/webp",
          upsert: true,
        });

      if (error) {
        toast({
          title: "Avatar upload failed",
          description: error.message,
          variant: "error",
        });
        return;
      }

      const { data: pub } = supabase.storage
        .from(siteConfig.storage.postImagesBucket)
        .getPublicUrl(path);
      setAvatarUrl(pub.publicUrl);
      toast({ title: "Avatar ready! Click Save Changes.", variant: "info" });
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not process avatar.",
        variant: "error",
      });
    } finally {
      setUploadingAvatar(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateProfileAction({
        full_name: fullName,
        bio,
        avatar_url: avatarUrl || null,
        github_url: githubUrl,
        leetcode_url: leetcodeUrl,
        linkedin_url: linkedinUrl,
      });

      if (!res.success || !res.data) {
        toast({
          title: "Could not save profile",
          description: res.error,
          variant: "error",
        });
        return;
      }

      toast({ title: "Profile updated!", variant: "success" });
      onUpdated(res.data.profile);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit Profile"
      description="Update your display info, avatar, and coding links."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <Avatar src={avatarUrl || null} name={fullName || profile.full_name} size="xl" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadingAvatar}
              className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md hover:bg-primary-hover transition-colors cursor-pointer"
              aria-label="Upload avatar"
            >
              {uploadingAvatar ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </div>
          <div>
            <p className="text-sm font-semibold text-text">Profile Photo</p>
            <p className="text-xs text-text-muted">
              Max {siteConfig.storage.avatarMaxMB}MB • Auto-compressed on upload
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Display Name
          </label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={60}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="sf-input"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Bio
          </label>
          <textarea
            rows={3}
            maxLength={300}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="CS undergrad grinding DSA, building full-stack apps..."
            className="sf-input resize-none"
          />
          <p className="mt-1 text-right text-[10px] text-text-muted">
            {bio.length}/300
          </p>
        </div>

        <div className="space-y-3 pt-1">
          <p className="text-xs font-bold text-text">Coding & Social Links</p>
          <div>
            <label className="block text-[11px] font-medium text-text-muted mb-1">
              GitHub URL
            </label>
            <input
              type="text"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/yourusername"
              className="sf-input"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-text-muted mb-1">
              LeetCode URL
            </label>
            <input
              type="text"
              value={leetcodeUrl}
              onChange={(e) => setLeetcodeUrl(e.target.value)}
              placeholder="https://leetcode.com/u/yourusername"
              className="sf-input"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-text-muted mb-1">
              LinkedIn URL
            </label>
            <input
              type="text"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://linkedin.com/in/yourusername"
              className="sf-input"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} disabled={uploadingAvatar}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}

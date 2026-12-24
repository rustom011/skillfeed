"use client";

import imageCompression from "browser-image-compression";
import { siteConfig } from "@/config/site";

export async function compressPostImage(file: File): Promise<File> {
  if (file.size > siteConfig.storage.postImageMaxBytes) {
    throw new Error(
      `Image must be ${siteConfig.storage.postImageMaxMB}MB or smaller.`
    );
  }

  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (PNG, JPG, WebP, or GIF).");
  }

  // Preserve animated GIFs as-is since canvas re-encoding strips animation
  if (file.type === "image/gif") {
    return file;
  }

  try {
    const compressed = await imageCompression(file, {
      maxSizeMB: 0.65,
      maxWidthOrHeight: 1600,
      useWebWorker: true,
      fileType: file.type === "image/png" ? "image/webp" : "image/jpeg",
    });
    return compressed.size < file.size ? compressed : file;
  } catch {
    return file;
  }
}

export async function compressAvatarImage(file: File): Promise<File> {
  if (file.size > siteConfig.storage.avatarMaxBytes) {
    throw new Error(
      `Avatar must be ${siteConfig.storage.avatarMaxMB}MB or smaller.`
    );
  }

  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file.");
  }

  try {
    const compressed = await imageCompression(file, {
      maxSizeMB: 0.2,
      maxWidthOrHeight: 512,
      useWebWorker: true,
      fileType: "image/webp",
    });
    return compressed.size < file.size ? compressed : file;
  } catch {
    return file;
  }
}

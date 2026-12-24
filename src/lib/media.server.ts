import fs from "node:fs/promises";
import path from "node:path";

const MEDIA_ROOT = path.resolve(process.cwd(), "storage", "media");

export function resolveMediaPath(storagePath: string): string | null {
  const clean = String(storagePath ?? "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");
  if (!clean || clean.includes("..")) return null;
  const full = path.resolve(MEDIA_ROOT, clean);
  if (!full.startsWith(MEDIA_ROOT + path.sep) && full !== MEDIA_ROOT) return null;
  return full;
}

export async function saveMediaFile(storagePath: string, bytes: Uint8Array): Promise<void> {
  const full = resolveMediaPath(storagePath);
  if (!full) throw new Error("Invalid media path");
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, bytes);
}

export async function removeMediaFiles(paths: string[]): Promise<void> {
  for (const p of paths) {
    const full = resolveMediaPath(p);
    if (!full) continue;
    try {
      await fs.unlink(full);
    } catch {
      // ignore missing file
    }
  }
}

export function guessMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".avif": "image/avif",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".m4v": "video/mp4",
    ".pdf": "application/pdf",
  };
  return map[ext] ?? "application/octet-stream";
}

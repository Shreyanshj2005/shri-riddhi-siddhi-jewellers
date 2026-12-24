import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { createFileRoute } from "@tanstack/react-router";
import { dbQueryOne } from "@/lib/db.server";
import { guessMimeType, resolveMediaPath } from "@/lib/media.server";

function existingFile(candidates: string[]): Promise<{ fullPath: string; size: number; mtime: Date } | null> {
  return (async () => {
    for (const candidate of candidates) {
      try {
        const stat = await fsp.stat(candidate);
        if (stat.isFile()) {
          return { fullPath: candidate, size: stat.size, mtime: stat.mtime };
        }
      } catch {
        // try next candidate
      }
    }
    return null;
  })();
}

function publicCandidates(relPath: string): string[] {
  const parts = relPath.split("/").filter(Boolean);
  return [
    path.resolve(process.cwd(), "public", ...parts),
    path.resolve(process.cwd(), ".output", "public", ...parts),
  ];
}

function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function pickFrom(list: string[], key: string): string {
  return list[stableHash(key) % list.length] ?? list[0]!;
}

function pickSeedProductImage(meta: {
  name?: string | null;
  slug?: string | null;
  cat_slug?: string | null;
  metal?: string | null;
  stone?: string | null;
  diamond_type?: string | null;
  style?: string | null;
  sort_order?: number | null;
}): string {
  const hay = [
    meta.name,
    meta.slug,
    meta.cat_slug,
    meta.metal,
    meta.stone,
    meta.diamond_type,
    meta.style,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const key = `${meta.slug || meta.name || ""}:${meta.sort_order ?? 0}`;

  if (hay.includes("mangalsutra")) return "images/seed/p-diamond-mangalsutra.jpg";
  if (hay.includes("bridal")) return "images/seed/p-gold-bridal-set.jpg";
  if (hay.includes("tennis") || hay.includes("bracelet")) return "images/seed/p-tennis-bracelet.jpg";
  if (hay.includes("bangle")) {
    return hay.includes("diamond")
      ? "images/seed/p-diamond-bangle.jpg"
      : pickFrom(["images/seed/p-gold-bangles.jpg", "images/seed/p-diamond-bangle.jpg"], key);
  }
  if (hay.includes("chain") || hay.includes("men")) return "images/seed/p-mens-gold-chain.jpg";
  if (hay.includes("nose")) {
    return pickFrom(["images/seed/p-solitaire-pendant.jpg", "images/seed/p-diamond-studs.jpg"], key);
  }
  if (hay.includes("emerald") && (hay.includes("ear") || hay.includes("stud"))) {
    return "images/seed/p-emerald-earrings.jpg";
  }
  if (hay.includes("ear") || hay.includes("stud")) {
    return pickFrom(["images/seed/p-diamond-studs.jpg", "images/seed/p-emerald-earrings.jpg"], key);
  }
  if (hay.includes("pearl") && hay.includes("neck")) return "images/seed/p-pearl-necklace.jpg";
  if (hay.includes("neck")) {
    return pickFrom(
      ["images/seed/p-diamond-necklace.jpg", "images/seed/p-pearl-necklace.jpg", "images/seed/p-gold-bridal-set.jpg"],
      key,
    );
  }
  if (hay.includes("pendant")) {
    return hay.includes("solitaire")
      ? "images/seed/p-solitaire-pendant.jpg"
      : pickFrom(["images/seed/p-halo-pendant.jpg", "images/seed/p-solitaire-pendant.jpg"], key);
  }
  if (hay.includes("ruby")) return "images/seed/p-ruby-ring.jpg";
  if (hay.includes("rose") && hay.includes("ring")) return "images/seed/p-rose-halo-ring.jpg";
  if (hay.includes("solitaire") && hay.includes("ring")) {
    return pickFrom(
      [
        "images/seed/p-solitaire-ring-1.jpg",
        "images/seed/p-solitaire-ring-2.jpg",
        "images/seed/p-solitaire-ring-3.jpg",
        "images/seed/p-solitaire-ring-4.jpg",
      ],
      key,
    );
  }
  if (hay.includes("ring")) {
    return pickFrom(
      [
        "images/seed/p-solitaire-ring-1.jpg",
        "images/seed/p-solitaire-ring-2.jpg",
        "images/seed/p-solitaire-ring-3.jpg",
        "images/seed/p-solitaire-ring-4.jpg",
        "images/seed/p-rose-halo-ring.jpg",
        "images/seed/p-ruby-ring.jpg",
      ],
      key,
    );
  }
  if (hay.includes("gold")) return "images/seed/p-gold-bangles.jpg";
  return "images/seed/p-diamond-necklace.jpg";
}

function streamFile(
  file: { fullPath: string; size: number; mtime: Date },
  request: Request,
  isFallback: boolean,
): Response {
  const total = file.size;
  const contentType = guessMimeType(file.fullPath);
  const range = request.headers.get("range");

  const headers = new Headers();
  headers.set("content-type", contentType);
  headers.set("accept-ranges", "bytes");
  headers.set("last-modified", file.mtime.toUTCString());
  headers.set(
    "cache-control",
    isFallback
      ? "public, max-age=300, stale-while-revalidate=600"
      : "public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable",
  );

  if (range) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (start >= 0 && start <= end && start < total) {
        const chunkSize = end - start + 1;
        headers.set("content-range", `bytes ${start}-${end}/${total}`);
        headers.set("content-length", String(chunkSize));
        headers.set("vary", "Range");
        const stream = Readable.toWeb(
          fs.createReadStream(file.fullPath, { start, end }),
        ) as ReadableStream;
        return new Response(stream, { status: 206, headers });
      }
    }
    headers.set("content-range", `bytes */${total}`);
    return new Response(null, { status: 416, headers });
  }

  headers.set("content-length", String(total));
  const stream = Readable.toWeb(fs.createReadStream(file.fullPath)) as ReadableStream;
  return new Response(stream, { status: 200, headers });
}

/**
 * Serves uploaded media files from local storage/media directory.
 * If an older Supabase-migrated file is missing from storage/media, falls back
 * gracefully to bundled assets in public/ so the storefront has zero broken media.
 */
export const Route = createFileRoute("/api/public/media/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const rawPath = decodeURIComponent(params._splat ?? "").replace(/^\/+/, "");
        const fullPath = resolveMediaPath(rawPath);
        if (!fullPath) return new Response("Not found", { status: 404 });

        // 1) Primary: real uploaded/restored file in storage/media
        const direct = await existingFile([fullPath]);
        if (direct) return streamFile(direct, request, false);

        const base = path.basename(rawPath);
        const ext = path.extname(base).toLowerCase();

        // 2) Direct seed match for products/p-*.jpg
        if (rawPath.startsWith("products/")) {
          const seedFile = await existingFile(publicCandidates(`images/seed/${base}`));
          if (seedFile) return streamFile(seedFile, request, true);
        }

        // 3) Hero video & poster fallbacks
        if (rawPath.startsWith("hero/")) {
          if (ext === ".mp4" || ext === ".webm" || ext === ".mov") {
            const heroVideo = await existingFile(publicCandidates("videos/hero-jewellery.mp4"));
            if (heroVideo) return streamFile(heroVideo, request, true);
          }
          const heroPoster = await existingFile(publicCandidates("images/seed/hero-poster.jpg"));
          if (heroPoster) return streamFile(heroPoster, request, true);
        }

        // 4) Offer banner fallback
        if (rawPath.startsWith("offer/")) {
          const banner = await existingFile(publicCandidates("images/seed/banner-diamond.jpg"));
          if (banner) return streamFile(banner, request, true);
        }

        // 5) Product image fallback matched to the product's name/category/stone/style
        let chosenRel = "images/seed/p-diamond-necklace.jpg";
        try {
          const meta = await dbQueryOne<{
            name: string | null;
            slug: string | null;
            cat_slug: string | null;
            metal: string | null;
            stone: string | null;
            diamond_type: string | null;
            style: string | null;
            sort_order: number | null;
          }>(
            `SELECT p.name, p.slug, c.slug AS cat_slug, p.metal, p.stone, p.diamond_type, p.style, pi.sort_order
             FROM product_images pi
             INNER JOIN products p ON p.id = pi.product_id
             LEFT JOIN categories c ON c.id = p.category_id
             WHERE pi.storage_path = ? OR pi.url = ?
             LIMIT 1`,
            [rawPath, `/api/public/media/${rawPath}`],
          );
          if (meta) chosenRel = pickSeedProductImage(meta);
        } catch {
          // keep default seed image
        }

        const fallback = await existingFile(publicCandidates(chosenRel));
        if (fallback) return streamFile(fallback, request, true);

        return new Response("Not found", { status: 404 });
      },
    },
  },
});

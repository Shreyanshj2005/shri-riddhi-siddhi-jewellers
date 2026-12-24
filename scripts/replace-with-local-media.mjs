import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";

const SEED_IMG_DIR = path.resolve("public/images/seed");
const HERO_VIDEO = path.resolve("public/videos/hero-jewellery.mp4");
const STORAGE_MEDIA_DIR = path.resolve("storage/media");

function stableHash(input) {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function pickFrom(list, key) {
  return list[stableHash(key) % list.length];
}

function pickProductImageFile(p, sortOrder = 0) {
  const hay = [p.name, p.slug, p.cat_slug, p.metal, p.stone, p.diamond_type, p.style]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const key = `${p.slug || p.name}:${sortOrder}`;

  if (hay.includes("mangalsutra")) return "p-diamond-mangalsutra.jpg";
  if (hay.includes("bridal")) return "p-gold-bridal-set.jpg";
  if (hay.includes("tennis") || hay.includes("bracelet")) return "p-tennis-bracelet.jpg";
  if (hay.includes("bangle")) {
    return hay.includes("diamond")
      ? "p-diamond-bangle.jpg"
      : pickFrom(["p-gold-bangles.jpg", "p-diamond-bangle.jpg"], key);
  }
  if (hay.includes("chain") || hay.includes("men")) return "p-mens-gold-chain.jpg";
  if (hay.includes("nose")) {
    return pickFrom(["p-solitaire-pendant.jpg", "p-diamond-studs.jpg"], key);
  }
  if (hay.includes("emerald") && (hay.includes("ear") || hay.includes("stud"))) {
    return "p-emerald-earrings.jpg";
  }
  if (hay.includes("ear") || hay.includes("stud")) {
    return pickFrom(["p-diamond-studs.jpg", "p-emerald-earrings.jpg"], key);
  }
  if (hay.includes("pearl") && hay.includes("neck")) return "p-pearl-necklace.jpg";
  if (hay.includes("neck")) {
    return pickFrom(["p-diamond-necklace.jpg", "p-pearl-necklace.jpg", "p-gold-bridal-set.jpg"], key);
  }
  if (hay.includes("pendant")) {
    return hay.includes("solitaire")
      ? "p-solitaire-pendant.jpg"
      : pickFrom(["p-halo-pendant.jpg", "p-solitaire-pendant.jpg"], key);
  }
  if (hay.includes("ruby")) return "p-ruby-ring.jpg";
  if (hay.includes("rose") && hay.includes("ring")) return "p-rose-halo-ring.jpg";
  if (hay.includes("solitaire") && hay.includes("ring")) {
    return pickFrom(
      ["p-solitaire-ring-1.jpg", "p-solitaire-ring-2.jpg", "p-solitaire-ring-3.jpg", "p-solitaire-ring-4.jpg"],
      key,
    );
  }
  if (hay.includes("ring")) {
    return pickFrom(
      [
        "p-solitaire-ring-1.jpg",
        "p-solitaire-ring-2.jpg",
        "p-solitaire-ring-3.jpg",
        "p-solitaire-ring-4.jpg",
        "p-rose-halo-ring.jpg",
        "p-ruby-ring.jpg",
      ],
      key,
    );
  }
  if (hay.includes("gold")) return "p-gold-bangles.jpg";
  return "p-diamond-necklace.jpg";
}

// 1) Copy real local assets into storage/media/{products,hero,banner}/
await fs.mkdir(path.join(STORAGE_MEDIA_DIR, "products"), { recursive: true });
await fs.mkdir(path.join(STORAGE_MEDIA_DIR, "hero"), { recursive: true });
await fs.mkdir(path.join(STORAGE_MEDIA_DIR, "banner"), { recursive: true });

const seedFiles = await fs.readdir(SEED_IMG_DIR);
const mediaEntries = [];

for (const file of seedFiles) {
  if (!/\.(jpg|jpeg|png|webp)$/i.test(file)) continue;
  if (file === "srsj-logo.png") continue;

  const src = path.join(SEED_IMG_DIR, file);
  const stat = await fs.stat(src);
  const ext = path.extname(file).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";

  let kind = "banner";
  let storagePath = `banner/${file}`;
  if (file.startsWith("p-")) {
    kind = "product";
    storagePath = `products/${file}`;
  } else if (file.startsWith("hero-")) {
    kind = "hero";
    storagePath = `hero/${file}`;
  }

  await fs.copyFile(src, path.join(STORAGE_MEDIA_DIR, ...storagePath.split("/")));
  mediaEntries.push({
    path: storagePath,
    url: `/images/seed/${file}`,
    file_name: file,
    mime_type: mime,
    size_bytes: stat.size,
    kind,
  });
}

const heroStat = await fs.stat(HERO_VIDEO);
await fs.copyFile(HERO_VIDEO, path.join(STORAGE_MEDIA_DIR, "hero", "hero-jewellery.mp4"));
mediaEntries.push({
  path: "hero/hero-jewellery.mp4",
  url: "/videos/hero-jewellery.mp4",
  file_name: "hero-jewellery.mp4",
  mime_type: "video/mp4",
  size_bytes: heroStat.size,
  kind: "hero",
});

const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
});

try {
  // 2) Replace old dead media table entries with only real existing assets
  const [delMedia] = await conn.query("DELETE FROM media");
  for (const m of mediaEntries) {
    await conn.execute(
      `INSERT INTO media (id, bucket, path, url, file_name, mime_type, size_bytes, kind)
       VALUES (?, 'media', ?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), m.path, m.url, m.file_name, m.mime_type, m.size_bytes, m.kind],
    );
  }
  console.log(`✓ media table replaced: removed ${delMedia.affectedRows} old rows, inserted ${mediaEntries.length} real local assets`);

  // 3) Replace all dead product_images rows with clean /images/seed/p-*.jpg URLs (keeping existing image order & counts)
  const [products] = await conn.query(`
    SELECT p.id, p.name, p.slug, c.slug AS cat_slug, p.metal, p.stone, p.diamond_type, p.style
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
  `);
  const prodById = new Map(products.map((p) => [p.id, p]));

  const [oldImgs] = await conn.query("SELECT id, product_id, sort_order FROM product_images ORDER BY product_id, sort_order");
  let updatedImgs = 0;
  const primaryImgByProduct = new Map();

  for (const img of oldImgs) {
    const p = prodById.get(img.product_id);
    if (!p) continue;
    const file = pickProductImageFile(p, img.sort_order ?? 0);
    const url = `/images/seed/${file}`;
    const storagePath = `products/${file}`;

    await conn.execute(
      "UPDATE product_images SET url = ?, storage_path = ?, alt = ? WHERE id = ?",
      [url, storagePath, p.name, img.id],
    );
    if (!primaryImgByProduct.has(p.id)) {
      primaryImgByProduct.set(p.id, url);
    }
    updatedImgs++;
  }
  console.log(`✓ product_images replaced: ${updatedImgs} rows now point directly to real /images/seed/p-*.jpg files`);

  // 4) Update any dead Supabase/old /api/public/media/product/17... URLs in order_items
  const [oldOrderItems] = await conn.query(
    `SELECT id, product_id, product_name FROM order_items
     WHERE product_image LIKE '/api/public/media/product/%' OR product_image LIKE '%supabase.co%'`,
  );
  for (const oi of oldOrderItems) {
    const url =
      (oi.product_id && primaryImgByProduct.get(oi.product_id)) ||
      `/images/seed/${pickProductImageFile({ name: oi.product_name, slug: oi.product_name }, 0)}`;
    await conn.execute("UPDATE order_items SET product_image = ? WHERE id = ?", [url, oi.id]);
  }
  console.log(`✓ order_items thumbnails updated: ${oldOrderItems.length} rows`);

  // 5) Ensure settings.hero and settings.about point to real local assets
  const [heroRows] = await conn.query("SELECT `value` FROM settings WHERE `key` = 'hero'");
  const heroVal =
    typeof heroRows[0]?.value === "string" ? JSON.parse(heroRows[0].value) : (heroRows[0]?.value ?? {});
  await conn.execute("UPDATE settings SET `value` = ? WHERE `key` = 'hero'", [
    JSON.stringify({
      ...heroVal,
      video_url: "/videos/hero-jewellery.mp4",
      poster_url: "/images/seed/hero-poster.jpg",
      videos: [
        {
          heading: heroVal.heading || "Elegance That Lasts Forever",
          subtitle:
            heroVal.subtitle ||
            "Discover exquisite jewellery, diamonds and certified gemstones crafted for life's most precious moments.",
          video_url: "/videos/hero-jewellery.mp4",
          poster_url: "/images/seed/hero-poster.jpg",
          primary_cta: heroVal.primary_cta || "Explore Collection",
          primary_link: heroVal.primary_link || "/jewellery",
          secondary_cta: heroVal.secondary_cta || "Visit Our Showroom",
          secondary_link: heroVal.secondary_link || "/contact",
        },
      ],
    }),
  ]);

  const [aboutRows] = await conn.query("SELECT `value` FROM settings WHERE `key` = 'about'");
  const aboutVal =
    typeof aboutRows[0]?.value === "string" ? JSON.parse(aboutRows[0].value) : (aboutRows[0]?.value ?? {});
  await conn.execute("UPDATE settings SET `value` = ? WHERE `key` = 'about'", [
    JSON.stringify({ ...aboutVal, image_url: "/images/seed/about-showroom.jpg" }),
  ]);

  // 6) Verify zero dead URLs remain anywhere
  const [[badProdImgs]] = await conn.query(
    "SELECT COUNT(*) AS c FROM product_images WHERE url NOT LIKE '/images/seed/%'",
  );
  const [[badMedia]] = await conn.query(
    "SELECT COUNT(*) AS c FROM media WHERE url NOT LIKE '/images/seed/%' AND url NOT LIKE '/videos/%'",
  );
  const [[badCats]] = await conn.query(
    "SELECT COUNT(*) AS c FROM categories WHERE catalog_image_url LIKE '%supabase.co%' OR image_url LIKE '%supabase.co%'",
  );
  const [[badOffers]] = await conn.query(
    "SELECT COUNT(*) AS c FROM offers WHERE image_url LIKE '%supabase.co%' OR image_url LIKE '/api/public/media/%'",
  );
  const [[badOrders]] = await conn.query(
    "SELECT COUNT(*) AS c FROM order_items WHERE product_image LIKE '%supabase.co%' OR product_image LIKE '/api/public/media/product/%'",
  );

  console.log("\n=== CLEANLINESS CHECK ===");
  console.log("  old/dead product_images remaining:", badProdImgs.c);
  console.log("  old/dead media rows remaining:", badMedia.c);
  console.log("  dead supabase category URLs remaining:", badCats.c);
  console.log("  old/dead offer URLs remaining:", badOffers.c);
  console.log("  old/dead order_items URLs remaining:", badOrders.c);
} finally {
  await conn.end();
}

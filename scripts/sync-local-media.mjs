import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";

const seedDir = path.resolve("public/images/seed");
const storageProductsDir = path.resolve("storage/media/products");
await fs.mkdir(storageProductsDir, { recursive: true });

// 1) Copy all bundled product seed images into storage/media/products/
const files = await fs.readdir(seedDir);
let copied = 0;
for (const file of files) {
  if (file.startsWith("p-") && file.endsWith(".jpg")) {
    await fs.copyFile(path.join(seedDir, file), path.join(storageProductsDir, file));
    copied++;
  }
}
console.log(`✓ Copied ${copied} product seed images -> storage/media/products/`);

// 2) Update settings.hero, settings.about, and dead Supabase URLs in categories
const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
});

try {
  // Hero setting -> use bundled /videos/hero-jewellery.mp4 + /images/seed/hero-poster.jpg
  const [heroRows] = await conn.query("SELECT `value` FROM settings WHERE `key` = 'hero'");
  const heroVal =
    typeof heroRows[0]?.value === "string"
      ? JSON.parse(heroRows[0].value)
      : (heroRows[0]?.value ?? {});

  const nextHero = {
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
  };

  await conn.execute("UPDATE settings SET `value` = ? WHERE `key` = 'hero'", [
    JSON.stringify(nextHero),
  ]);
  console.log("✓ Updated settings.hero -> /videos/hero-jewellery.mp4 + /images/seed/hero-poster.jpg");

  // About setting -> use bundled /images/seed/about-showroom.jpg if empty
  const [aboutRows] = await conn.query("SELECT `value` FROM settings WHERE `key` = 'about'");
  const aboutVal =
    typeof aboutRows[0]?.value === "string"
      ? JSON.parse(aboutRows[0].value)
      : (aboutRows[0]?.value ?? {});
  if (!aboutVal.image_url) {
    aboutVal.image_url = "/images/seed/about-showroom.jpg";
    await conn.execute("UPDATE settings SET `value` = ? WHERE `key` = 'about'", [
      JSON.stringify(aboutVal),
    ]);
    console.log("✓ Updated settings.about.image_url -> /images/seed/about-showroom.jpg");
  }

  // Categories -> replace dead motfzydmwdmjdaqwcnsa.supabase.co URLs with local /images/seed/
  const catMap = {
    rings: "/images/seed/p-solitaire-ring-1.jpg",
    necklaces: "/images/seed/p-diamond-necklace.jpg",
    earrings: "/images/seed/p-diamond-studs.jpg",
    pendants: "/images/seed/p-halo-pendant.jpg",
    bracelets: "/images/seed/p-tennis-bracelet.jpg",
    bangles: "/images/seed/p-diamond-bangle.jpg",
    mangalsutra: "/images/seed/p-diamond-mangalsutra.jpg",
    "nose-pins": "/images/seed/p-solitaire-pendant.jpg",
    chains: "/images/seed/p-mens-gold-chain.jpg",
    "gold-jewellery": "/images/seed/banner-gold.jpg",
    "diamond-jewellery": "/images/seed/banner-diamond.jpg",
    "solitaire-jewellery": "/images/seed/p-solitaire-ring-3.jpg",
    "gemstone-jewellery": "/images/seed/banner-gemstones.jpg",
    "bridal-jewellery": "/images/seed/p-gold-bridal-set.jpg",
    "silver-jewellery": "/images/seed/p-pearl-necklace.jpg",
  };

  for (const [slug, url] of Object.entries(catMap)) {
    const [res] = await conn.execute(
      `UPDATE categories
       SET catalog_image_url = CASE
         WHEN catalog_image_url IS NULL OR catalog_image_url = '' OR catalog_image_url LIKE '%supabase.co%'
         THEN ? ELSE catalog_image_url END,
       image_url = CASE
         WHEN image_url IS NULL OR image_url = '' OR image_url LIKE '%supabase.co%'
         THEN ? ELSE image_url END
       WHERE slug = ?`,
      [url, url, slug],
    );
    if (res.affectedRows > 0) {
      console.log(`  ✓ category '${slug}' -> ${url}`);
    }
  }

  console.log("\nDone! All dead Supabase category URLs, hero video, and about photo updated.");
} finally {
  await conn.end();
}

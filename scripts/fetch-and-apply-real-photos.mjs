import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";

const OUT_DIR = path.resolve("public/images/real");
const STORAGE_DIR = path.resolve("storage/media/real");
await fs.mkdir(OUT_DIR, { recursive: true });
await fs.mkdir(STORAGE_DIR, { recursive: true });

// Direct royalty-free Unsplash & Pexels jewellery photos returned by search_web
const CANDIDATES = [
  // Rings
  { file: "ring-diamond-1.jpg", cat: "ring", url: "https://images.unsplash.com/photo-1787520320974-96faac877506?auto=format&fit=crop&w=1000&q=85" },
  { file: "ring-diamond-2.jpg", cat: "ring", url: "https://images.unsplash.com/photo-1530901729437-5372782e53f2?auto=format&fit=crop&w=1000&q=85" },
  { file: "ring-diamond-3.jpg", cat: "ring", url: "https://images.unsplash.com/photo-1788495545073-51161449ca9e?auto=format&fit=crop&w=1000&q=85" },
  { file: "ring-diamond-4.jpg", cat: "ring", url: "https://images.unsplash.com/photo-1793867070351-affc0cde1c41?auto=format&fit=crop&w=1000&q=85" },
  { file: "ring-gold-1.jpg", cat: "ring", url: "https://images.pexels.com/photos/16853521/pexels-photo-16853521.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "ring-gold-2.jpg", cat: "ring", url: "https://images.pexels.com/photos/2849742/pexels-photo-2849742.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "ring-gold-3.jpg", cat: "ring", url: "https://images.pexels.com/photos/17261921/pexels-photo-17261921.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "ring-gold-4.jpg", cat: "ring", url: "https://images.pexels.com/photos/11378845/pexels-photo-11378845.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "ring-wedding-1.jpg", cat: "ring", url: "https://images.pexels.com/photos/17833396/pexels-photo-17833396.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "ring-wedding-2.jpg", cat: "ring", url: "https://images.pexels.com/photos/18706408/pexels-photo-18706408.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "ring-wedding-3.jpg", cat: "ring", url: "https://images.pexels.com/photos/32527824/pexels-photo-32527824.jpeg?auto=compress&cs=tinysrgb&w=1000" },

  // Necklaces & Pendants
  { file: "necklace-gold-1.jpg", cat: "necklace", url: "https://images.unsplash.com/photo-1758995115682-1452a1a9e35b?auto=format&fit=crop&w=1000&q=85" },
  { file: "necklace-gold-2.jpg", cat: "necklace", url: "https://images.pexels.com/photos/29043373/pexels-photo-29043373.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "necklace-diamond-1.jpg", cat: "necklace", url: "https://images.pexels.com/photos/37798256/pexels-photo-37798256.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "necklace-diamond-2.jpg", cat: "necklace", url: "https://images.pexels.com/photos/20838859/pexels-photo-20838859.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "necklace-display-1.jpg", cat: "necklace", url: "https://images.pexels.com/photos/28976815/pexels-photo-28976815/free-photo-of-elegant-gold-necklace-on-display-mannequin.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "necklace-chain-1.jpg", cat: "chain", url: "https://images.pexels.com/photos/8706570/pexels-photo-8706570.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "necklace-chain-2.jpg", cat: "chain", url: "https://images.pexels.com/photos/7679824/pexels-photo-7679824.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "necklace-chain-3.jpg", cat: "chain", url: "https://images.pexels.com/photos/10816570/pexels-photo-10816570.jpeg?auto=compress&cs=tinysrgb&w=1000" },

  // Pendants
  { file: "pendant-gold-1.jpg", cat: "pendant", url: "https://images.unsplash.com/photo-1758995115543-983c55f98a33?auto=format&fit=crop&w=1000&q=85" },
  { file: "pendant-gold-2.jpg", cat: "pendant", url: "https://images.unsplash.com/photo-1787520543189-8ce72b56ea19?auto=format&fit=crop&w=1000&q=85" },
  { file: "pendant-gold-3.jpg", cat: "pendant", url: "https://images.unsplash.com/photo-1782400027969-a4970b076eb1?auto=format&fit=crop&w=1000&q=85" },
  { file: "pendant-gold-4.jpg", cat: "pendant", url: "https://images.unsplash.com/photo-1780566759965-bac4359fd976?auto=format&fit=crop&w=1000&q=85" },
  { file: "pendant-gold-5.jpg", cat: "pendant", url: "https://images.unsplash.com/photo-1578747522302-b987fbec4465?auto=format&fit=crop&w=1000&q=85" },
  { file: "pendant-studio-1.jpg", cat: "pendant", url: "https://images.pexels.com/photos/19564918/pexels-photo-19564918/free-photo-of-necklace-and-pink-flowers-in-a-studio.jpeg?auto=compress&cs=tinysrgb&w=1000" },

  // Earrings
  { file: "earrings-diamond-1.jpg", cat: "earring", url: "https://images.pexels.com/photos/10976654/pexels-photo-10976654.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "earrings-gold-1.jpg", cat: "earring", url: "https://images.pexels.com/photos/37601639/pexels-photo-37601639.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "earrings-gold-2.jpg", cat: "earring", url: "https://images.pexels.com/photos/31285201/pexels-photo-31285201.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "earrings-set-1.jpg", cat: "earring", url: "https://images.pexels.com/photos/6924156/pexels-photo-6924156.jpeg?auto=compress&cs=tinysrgb&w=1000" },

  // Bracelets, Bangles & Bridal
  { file: "bracelet-gold-1.jpg", cat: "bracelet", url: "https://images.unsplash.com/photo-1793614831946-03b0acbb50f6?auto=format&fit=crop&w=1000&q=85" },
  { file: "bracelet-rose-1.jpg", cat: "bracelet", url: "https://images.unsplash.com/photo-1721034909472-390b9325f415?auto=format&fit=crop&w=1000&q=85" },
  { file: "bangles-gold-1.jpg", cat: "bangle", url: "https://images.pexels.com/photos/37485307/pexels-photo-37485307/free-photo-of-close-up-of-intricate-golden-bangles.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "bangles-trad-1.jpg", cat: "bangle", url: "https://images.pexels.com/photos/30703873/pexels-photo-30703873/free-photo-of-close-up-of-woman-wearing-traditional-bangles.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "bridal-indian-1.jpg", cat: "bridal", url: "https://images.pexels.com/photos/29038003/pexels-photo-29038003/free-photo-of-elegant-traditional-indian-wedding-jewelry-display.jpeg?auto=compress&cs=tinysrgb&w=1000" },
  { file: "bridal-indian-2.jpg", cat: "bridal", url: "https://images.pexels.com/photos/39944939/pexels-photo-39944939/free-photo-of-elegant-indian-bride-in-traditional-saree.jpeg?auto=compress&cs=tinysrgb&w=1000" },
];

const downloadedByCat = {
  ring: [],
  necklace: [],
  pendant: [],
  earring: [],
  bracelet: [],
  bangle: [],
  chain: [],
  bridal: [],
};

const mediaRows = [];

console.log(`Downloading ${CANDIDATES.length} royalty-free real jewellery photos...`);
for (const c of CANDIDATES) {
  try {
    const res = await fetch(c.url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(12_000),
    });
    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.startsWith("image/")) {
      console.log(`  [skip] ${c.file}: HTTP ${res.status} ${ct}`);
      continue;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength < 15_000) {
      console.log(`  [skip] ${c.file}: too small (${buf.byteLength} bytes)`);
      continue;
    }
    await fs.writeFile(path.join(OUT_DIR, c.file), buf);
    await fs.writeFile(path.join(STORAGE_DIR, c.file), buf);
    const localUrl = `/images/real/${c.file}`;
    downloadedByCat[c.cat].push(localUrl);
    mediaRows.push({
      path: `real/${c.file}`,
      url: localUrl,
      file_name: c.file,
      mime_type: ct.split(";")[0] || "image/jpeg",
      size_bytes: buf.byteLength,
    });
    console.log(`  ✓ ${c.file} (${Math.round(buf.byteLength / 1024)} KB)`);
  } catch (err) {
    console.log(`  [skip] ${c.file}: ${err.message}`);
  }
}

// Merge with existing studio collection & seed photos for massive variety
const POOLS = {
  rings: [
    "/images/seed/p-solitaire-ring-1.jpg",
    "/images/seed/p-rose-halo-ring.jpg",
    "/images/seed/p-solitaire-ring-2.jpg",
    "/images/seed/p-ruby-ring.jpg",
    "/images/seed/p-solitaire-ring-3.jpg",
    "/images/seed/p-solitaire-ring-4.jpg",
    ...downloadedByCat.ring,
  ],
  necklaces: [
    "/images/collection/south-sea-pearl-necklace.jpg",
    "/images/collection/antique-gold-choker.jpg",
    "/images/collection/royal-bridal-set.jpg",
    "/images/seed/p-diamond-necklace.jpg",
    "/images/seed/p-pearl-necklace.jpg",
    "/images/seed/p-gold-bridal-set.jpg",
    ...downloadedByCat.necklace,
  ],
  pendants: [
    "/images/collection/blue-sapphire-pendant.jpg",
    "/images/collection/kids-gold-pendant.jpg",
    "/images/seed/p-halo-pendant.jpg",
    "/images/seed/p-solitaire-pendant.jpg",
    ...downloadedByCat.pendant,
  ],
  earrings: [
    "/images/collection/emerald-drop-earrings.jpg",
    "/images/seed/p-diamond-studs.jpg",
    "/images/seed/p-emerald-earrings.jpg",
    ...downloadedByCat.earring,
  ],
  bracelets: [
    "/images/collection/diamond-tennis-bracelet.jpg",
    "/images/collection/sterling-silver-bracelet.jpg",
    "/images/seed/p-tennis-bracelet.jpg",
    ...downloadedByCat.bracelet,
  ],
  bangles: [
    "/images/collection/gold-filigree-bangles.jpg",
    "/images/seed/p-diamond-bangle.jpg",
    "/images/seed/p-gold-bangles.jpg",
    ...downloadedByCat.bangle,
  ],
  mangalsutra: [
    "/images/collection/diamond-mangalsutra.jpg",
    "/images/seed/p-diamond-mangalsutra.jpg",
    ...downloadedByCat.necklace.slice(0, 2),
  ],
  chains: [
    "/images/collection/mens-gold-chain.jpg",
    "/images/seed/p-mens-gold-chain.jpg",
    ...downloadedByCat.chain,
  ],
  bridal: [
    "/images/collection/royal-bridal-set.jpg",
    "/images/collection/antique-gold-choker.jpg",
    "/images/seed/p-gold-bridal-set.jpg",
    ...downloadedByCat.bridal,
  ],
  nose_pins: [
    "/images/seed/p-diamond-studs.jpg",
    "/images/seed/p-solitaire-pendant.jpg",
    "/images/collection/blue-sapphire-pendant.jpg",
    ...downloadedByCat.earring.slice(0, 3),
  ],
  kids: [
    "/images/collection/kids-gold-pendant.jpg",
    "/images/seed/p-solitaire-pendant.jpg",
  ],
};

function stableHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function getPool(p) {
  const hay = [p.name, p.slug, p.cat_slug, p.metal, p.stone, p.diamond_type, p.style]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (hay.includes("mangalsutra")) return POOLS.mangalsutra;
  if (hay.includes("bridal")) return POOLS.bridal;
  if (hay.includes("kids") || hay.includes("baby")) return POOLS.kids;
  if (hay.includes("tennis") || hay.includes("bracelet")) return POOLS.bracelets;
  if (hay.includes("bangle")) return POOLS.bangles;
  if (hay.includes("chain") || (hay.includes("men") && !hay.includes("ring"))) return POOLS.chains;
  if (hay.includes("nose")) return POOLS.nose_pins;
  if (hay.includes("ear") || hay.includes("stud")) return POOLS.earrings;
  if (hay.includes("pendant")) return POOLS.pendants;
  if (hay.includes("neck") || hay.includes("choker")) return POOLS.necklaces;
  if (hay.includes("ring")) return POOLS.rings;
  return POOLS.necklaces;
}

const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
});

try {
  // Register newly downloaded real photos in media table
  for (const m of mediaRows) {
    await conn.execute(
      `INSERT INTO media (id, bucket, path, url, file_name, mime_type, size_bytes, kind)
       VALUES (?, 'media', ?, ?, ?, ?, ?, 'product')
       ON DUPLICATE KEY UPDATE url = VALUES(url), size_bytes = VALUES(size_bytes)`,
      [crypto.randomUUID(), m.path, m.url, m.file_name, m.mime_type, m.size_bytes],
    );
  }
  console.log(`\n✓ Downloaded & registered ${mediaRows.length} NEW real jewellery photos!`);

  const [products] = await conn.query(`
    SELECT p.id, p.name, p.slug, c.slug AS cat_slug, p.metal, p.stone, p.diamond_type, p.style
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
  `);
  const [images] = await conn.query(
    "SELECT id, product_id, sort_order FROM product_images ORDER BY product_id, sort_order ASC",
  );
  const imgsByProduct = new Map();
  for (const img of images) {
    const list = imgsByProduct.get(img.product_id) ?? [];
    list.push(img);
    imgsByProduct.set(img.product_id, list);
  }

  const usedUrls = new Set();
  const primaryByProduct = new Map();
  let updated = 0;

  // Assign unique starting offset per category to maximize variety across every product
  const catCursor = new Map();
  for (const p of products) {
    const pImgs = imgsByProduct.get(p.id) ?? [];
    if (pImgs.length === 0) continue;

    // Preserve bespoke generated images for our 12 flagship collection items
    const flagship = {
      "aurelia-diamond-tennis-bracelet": "/images/collection/diamond-tennis-bracelet.jpg",
      "chandrika-diamond-mangalsutra": "/images/collection/diamond-mangalsutra.jpg",
      "zambian-emerald-halo-drop-earrings": "/images/collection/emerald-drop-earrings.jpg",
      "burmese-ruby-royal-halo-ring": "/images/collection/ruby-diamond-ring.jpg",
      "ceylon-blue-sapphire-diamond-pendant": "/images/collection/blue-sapphire-pendant.jpg",
      "south-sea-pearl-diamond-clasp-necklace": "/images/collection/south-sea-pearl-necklace.jpg",
      "rajwada-22k-antique-gold-temple-choker": "/images/collection/antique-gold-choker.jpg",
      "maharani-kundan-bridal-jewellery-set": "/images/collection/royal-bridal-set.jpg",
      "surya-22k-mens-curb-link-gold-chain": "/images/collection/mens-gold-chain.jpg",
      "veda-22k-gold-filigree-bangles-pair": "/images/collection/gold-filigree-bangles.jpg",
      "minimalist-925-sterling-silver-cuff-bracelet": "/images/collection/sterling-silver-bracelet.jpg",
      "tara-kids-22k-gold-star-pearl-pendant": "/images/collection/kids-gold-pendant.jpg",
    };

    const pool = getPool(p);
    const poolKey = p.cat_slug || "other";
    const start = (catCursor.get(poolKey) ?? 0);
    catCursor.set(poolKey, start + 1);

    for (let i = 0; i < pImgs.length; i++) {
      const img = pImgs[i];
      const url =
        i === 0 && flagship[p.slug]
          ? flagship[p.slug]
          : pool[(start + i + stableHash(p.slug || p.name)) % pool.length];
      const storagePath = url.replace(/^\/images\//, "");

      await conn.execute(
        "UPDATE product_images SET url = ?, storage_path = ?, alt = ? WHERE id = ?",
        [url, storagePath, p.name, img.id],
      );
      usedUrls.add(url);
      if (i === 0) primaryByProduct.set(p.id, url);
      updated++;
    }
  }

  // Sync order_items thumbnails
  const [orderItems] = await conn.query("SELECT id, product_id FROM order_items WHERE product_id IS NOT NULL");
  for (const oi of orderItems) {
    const url = primaryByProduct.get(oi.product_id);
    if (url) {
      await conn.execute("UPDATE order_items SET product_image = ? WHERE id = ?", [url, oi.id]);
    }
  }

  console.log(`✓ Updated ${updated} product_images across ${primaryByProduct.size} products`);
  console.log(`✓ Total distinct REAL photos in active use: ${usedUrls.size}`);
} finally {
  await conn.end();
}

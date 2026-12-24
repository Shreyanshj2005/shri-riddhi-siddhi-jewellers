import "dotenv/config";
import mysql from "mysql2/promise";

const POOLS = {
  rings_solitaire: [
    "/images/seed/p-solitaire-ring-1.jpg",
    "/images/seed/p-solitaire-ring-2.jpg",
    "/images/seed/p-solitaire-ring-3.jpg",
    "/images/seed/p-solitaire-ring-4.jpg",
  ],
  rings_all: [
    "/images/seed/p-solitaire-ring-1.jpg",
    "/images/seed/p-rose-halo-ring.jpg",
    "/images/seed/p-solitaire-ring-2.jpg",
    "/images/seed/p-ruby-ring.jpg",
    "/images/seed/p-solitaire-ring-3.jpg",
    "/images/seed/p-solitaire-ring-4.jpg",
  ],
  necklaces: [
    "/images/collection/south-sea-pearl-necklace.jpg",
    "/images/collection/antique-gold-choker.jpg",
    "/images/seed/p-diamond-necklace.jpg",
    "/images/collection/royal-bridal-set.jpg",
    "/images/seed/p-pearl-necklace.jpg",
    "/images/seed/p-gold-bridal-set.jpg",
  ],
  earrings: [
    "/images/collection/emerald-drop-earrings.jpg",
    "/images/seed/p-diamond-studs.jpg",
    "/images/seed/p-emerald-earrings.jpg",
  ],
  pendants: [
    "/images/collection/blue-sapphire-pendant.jpg",
    "/images/seed/p-halo-pendant.jpg",
    "/images/seed/p-solitaire-pendant.jpg",
    "/images/collection/kids-gold-pendant.jpg",
  ],
  bracelets: [
    "/images/collection/diamond-tennis-bracelet.jpg",
    "/images/collection/sterling-silver-bracelet.jpg",
    "/images/seed/p-tennis-bracelet.jpg",
  ],
  bangles: [
    "/images/collection/gold-filigree-bangles.jpg",
    "/images/seed/p-diamond-bangle.jpg",
    "/images/seed/p-gold-bangles.jpg",
  ],
  mangalsutra: [
    "/images/collection/diamond-mangalsutra.jpg",
    "/images/seed/p-diamond-mangalsutra.jpg",
  ],
  chains: [
    "/images/collection/mens-gold-chain.jpg",
    "/images/seed/p-mens-gold-chain.jpg",
  ],
  bridal: [
    "/images/collection/royal-bridal-set.jpg",
    "/images/collection/antique-gold-choker.jpg",
    "/images/seed/p-gold-bridal-set.jpg",
  ],
  nose_pins: [
    "/images/seed/p-diamond-studs.jpg",
    "/images/seed/p-solitaire-pendant.jpg",
    "/images/collection/blue-sapphire-pendant.jpg",
  ],
  kids: [
    "/images/collection/kids-gold-pendant.jpg",
    "/images/seed/p-solitaire-pendant.jpg",
  ],
  silver: [
    "/images/collection/sterling-silver-bracelet.jpg",
    "/images/seed/p-diamond-bangle.jpg",
  ],
};

function stableHash(input) {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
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
  if (hay.includes("silver") && hay.includes("bracelet")) return POOLS.silver;
  if (hay.includes("tennis") || hay.includes("bracelet")) return POOLS.bracelets;
  if (hay.includes("bangle")) return POOLS.bangles;
  if (hay.includes("chain") || (hay.includes("men") && !hay.includes("ring"))) return POOLS.chains;
  if (hay.includes("nose")) return POOLS.nose_pins;
  if (hay.includes("emerald") && (hay.includes("ear") || hay.includes("stud"))) {
    return ["/images/collection/emerald-drop-earrings.jpg", "/images/seed/p-emerald-earrings.jpg"];
  }
  if (hay.includes("ear") || hay.includes("stud")) return POOLS.earrings;
  if (hay.includes("sapphire") && hay.includes("pendant")) {
    return ["/images/collection/blue-sapphire-pendant.jpg", "/images/seed/p-halo-pendant.jpg"];
  }
  if (hay.includes("pendant")) return POOLS.pendants;
  if (hay.includes("pearl") && hay.includes("neck")) {
    return ["/images/collection/south-sea-pearl-necklace.jpg", "/images/seed/p-pearl-necklace.jpg"];
  }
  if (hay.includes("choker") || hay.includes("temple")) {
    return ["/images/collection/antique-gold-choker.jpg", "/images/seed/p-gold-bridal-set.jpg"];
  }
  if (hay.includes("neck")) return POOLS.necklaces;
  if (hay.includes("ruby") && hay.includes("ring")) {
    return ["/images/seed/p-ruby-ring.jpg", "/images/seed/p-rose-halo-ring.jpg"];
  }
  if (hay.includes("rose") && hay.includes("ring")) {
    return ["/images/seed/p-rose-halo-ring.jpg", "/images/seed/p-solitaire-ring-1.jpg"];
  }
  if (hay.includes("solitaire") && hay.includes("ring")) return POOLS.rings_solitaire;
  if (hay.includes("ring")) return POOLS.rings_all;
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

  let updated = 0;
  const usedUrls = new Set();
  const primaryByProduct = new Map();

  for (const p of products) {
    const pImgs = imgsByProduct.get(p.id) ?? [];
    if (pImgs.length === 0) continue;

    const pool = getPool(p);
    const offset = stableHash(p.slug || p.name) % pool.length;

    for (let i = 0; i < pImgs.length; i++) {
      const img = pImgs[i];
      const url = pool[(offset + i) % pool.length];
      const storagePath = url.startsWith("/images/collection/")
        ? url.replace("/images/collection/", "collection/")
        : url.replace("/images/seed/", "products/");

      await conn.execute(
        "UPDATE product_images SET url = ?, storage_path = ?, alt = ? WHERE id = ?",
        [url, storagePath, p.name, img.id],
      );
      usedUrls.add(url);
      if (i === 0) primaryByProduct.set(p.id, url);
      updated++;
    }
  }

  // Keep order_items thumbnails aligned with updated primary product images
  const [orderItems] = await conn.query("SELECT id, product_id FROM order_items WHERE product_id IS NOT NULL");
  let updatedOrders = 0;
  for (const oi of orderItems) {
    const url = primaryByProduct.get(oi.product_id);
    if (url) {
      await conn.execute("UPDATE order_items SET product_image = ? WHERE id = ?", [url, oi.id]);
      updatedOrders++;
    }
  }

  const [[pubCount]] = await conn.query(
    "SELECT COUNT(*) AS c FROM products p WHERE p.status = 'published' AND p.deleted_at IS NULL AND EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id)",
  );
  const [[totalPub]] = await conn.query(
    "SELECT COUNT(*) AS c FROM products WHERE status = 'published' AND deleted_at IS NULL",
  );
  const [[collectionUsed]] = await conn.query(
    "SELECT COUNT(*) AS c FROM product_images WHERE url LIKE '/images/collection/%'",
  );

  console.log(`✓ Updated ${updated} product_images across ${primaryByProduct.size} products`);
  console.log(`✓ Synced ${updatedOrders} order_items thumbnails`);
  console.log(`✓ Published products with realistic photos: ${pubCount.c} / ${totalPub.c}`);
  console.log(`✓ Distinct realistic studio photos in active use: ${usedUrls.size}`);
  console.log(`✓ product_images using new /images/collection/ photos: ${collectionUsed.c}`);
} finally {
  await conn.end();
}

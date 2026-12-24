import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";

const SCHEMA_FILE = path.resolve("db/mysql/001_schema.sql");
const SEED_FILE = path.resolve("db/mysql/002_seed.sql");
const IMAGE_DIR = path.resolve("public/images/seed");
const MEDIA_OUT_DIR = path.resolve("storage/media/products");

const products = [
  { file: "p-rose-halo-ring.jpg", name: "Rose Halo Ring", slug: "rose-halo-ring", category: "rings", metal: "Rose Gold", stone: "Diamond", diamond_type: "Natural Diamond", style: "Halo", occasions: ["Wedding", "Party"] },
  { file: "p-ruby-ring.jpg", name: "Ruby Diamond Ring", slug: "ruby-diamond-ring", category: "rings", metal: "Gold", stone: "Ruby", style: "Classic", occasions: ["Wedding", "Party"] },
  { file: "p-solitaire-ring-1.jpg", name: "Classic Solitaire Ring", slug: "classic-solitaire-ring", category: "rings", metal: "Gold", stone: "Solitaire", diamond_type: "Solitaire", style: "Solitaire", occasions: ["Engagement", "Wedding"] },
  { file: "p-solitaire-ring-2.jpg", name: "Elegant Solitaire Ring", slug: "elegant-solitaire-ring", category: "rings", metal: "Gold", stone: "Solitaire", diamond_type: "Solitaire", style: "Solitaire", occasions: ["Engagement"] },
  { file: "p-solitaire-ring-3.jpg", name: "Premium Solitaire Ring", slug: "premium-solitaire-ring", category: "rings", metal: "Gold", stone: "Solitaire", diamond_type: "Solitaire", style: "Solitaire", occasions: ["Engagement", "Wedding"] },
  { file: "p-solitaire-ring-4.jpg", name: "Signature Solitaire Ring", slug: "signature-solitaire-ring", category: "rings", metal: "Gold", stone: "Solitaire", diamond_type: "Solitaire", style: "Solitaire", occasions: ["Engagement"] },
  { file: "p-diamond-necklace.jpg", name: "Diamond Necklace", slug: "diamond-necklace", category: "diamond-jewellery", metal: "Gold", stone: "Diamond", style: "Necklace", occasions: ["Wedding", "Party"] },
  { file: "p-diamond-bangle.jpg", name: "Diamond Bangle", slug: "diamond-bangle", category: "diamond-jewellery", metal: "Gold", stone: "Diamond", style: "Bangle", occasions: ["Wedding", "Party"] },
  { file: "p-diamond-mangalsutra.jpg", name: "Diamond Mangalsutra", slug: "diamond-mangalsutra", category: "diamond-jewellery", metal: "Gold", stone: "Diamond", style: "Mangalsutra", occasions: ["Wedding"] },
  { file: "p-diamond-studs.jpg", name: "Diamond Stud Earrings", slug: "diamond-stud-earrings", category: "diamond-jewellery", metal: "Gold", stone: "Diamond", style: "Stud", occasions: ["Party", "Daily Wear"] },
  { file: "p-emerald-earrings.jpg", name: "Emerald Earrings", slug: "emerald-earrings", category: "gemstone-jewellery", metal: "Gold", stone: "Emerald", style: "Earrings", occasions: ["Party", "Wedding"] },
  { file: "p-gold-bangles.jpg", name: "Classic Gold Bangles", slug: "classic-gold-bangles", category: "gold-jewellery", metal: "Gold", purity: "22K", style: "Bangle", occasions: ["Wedding", "Traditional"] },
  { file: "p-gold-bridal-set.jpg", name: "Bridal Gold Set", slug: "bridal-gold-set", category: "bridal-jewellery", metal: "Gold", purity: "22K", style: "Bridal", occasions: ["Wedding", "Bridal"] },
  { file: "p-halo-pendant.jpg", name: "Diamond Halo Pendant", slug: "diamond-halo-pendant", category: "diamond-jewellery", metal: "Gold", stone: "Diamond", style: "Pendant", occasions: ["Party", "Daily Wear"] },
  { file: "p-mens-gold-chain.jpg", name: "Men's Gold Chain", slug: "mens-gold-chain", category: "gold-jewellery", metal: "Gold", purity: "22K", gender: "Men", style: "Chain", occasions: ["Daily Wear", "Traditional"] },
  { file: "p-pearl-necklace.jpg", name: "Pearl Necklace", slug: "pearl-necklace", category: "gemstone-jewellery", metal: "Gold", stone: "Pearl", style: "Necklace", occasions: ["Party", "Wedding"] },
  { file: "p-solitaire-pendant.jpg", name: "Solitaire Pendant", slug: "solitaire-pendant", category: "solitaire-jewellery", metal: "Gold", stone: "Solitaire", diamond_type: "Solitaire", style: "Pendant", occasions: ["Party", "Gift"] },
  { file: "p-tennis-bracelet.jpg", name: "Diamond Tennis Bracelet", slug: "diamond-tennis-bracelet", category: "diamond-jewellery", metal: "Gold", stone: "Diamond", style: "Tennis", occasions: ["Party", "Wedding"] },
];

function reqEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

async function main() {
  const withProducts = process.argv.includes("--with-products");
  const conn = await mysql.createConnection({
    host: reqEnv("MYSQL_HOST"),
    port: Number(process.env.MYSQL_PORT || 3306),
    user: reqEnv("MYSQL_USER"),
    password: process.env.MYSQL_PASSWORD ?? "",
    database: reqEnv("MYSQL_DATABASE"),
    multipleStatements: true,
    charset: "utf8mb4",
  });

  try {
    console.log("Connected to MySQL:", process.env.MYSQL_HOST, process.env.MYSQL_DATABASE);

    const schemaSql = await fs.readFile(SCHEMA_FILE, "utf8");
    await conn.query(schemaSql);
    console.log("✓ Schema applied (db/mysql/001_schema.sql)");

    const seedSql = await fs.readFile(SEED_FILE, "utf8");
    await conn.query(seedSql);
    console.log("✓ Baseline seed applied (db/mysql/002_seed.sql)");

    if (withProducts) {
      await fs.mkdir(MEDIA_OUT_DIR, { recursive: true });
      for (const product of products) {
        const [cats] = await conn.execute(
          "SELECT id, name FROM categories WHERE slug = ? LIMIT 1",
          [product.category],
        );
        const cat = cats[0];
        if (!cat) {
          console.warn(`  [skip] Category not found: ${product.category}`);
          continue;
        }

        const searchText = [
          product.name,
          product.metal,
          product.purity,
          product.gender,
          product.stone,
          product.diamond_type,
          product.style,
          ...(product.occasions ?? []),
          cat.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        const [existingRows] = await conn.execute(
          "SELECT id FROM products WHERE slug = ? LIMIT 1",
          [product.slug],
        );
        const existing = existingRows[0];
        let productId;

        if (existing) {
          productId = existing.id;
          await conn.execute(
            `UPDATE products SET
               name = ?, category_id = ?, metal = ?, purity = ?, gender = ?, stone = ?,
               style = ?, diamond_type = ?, occasions = ?, search_text = ?,
               status = 'published', deleted_at = NULL
             WHERE id = ?`,
            [
              product.name,
              cat.id,
              product.metal ?? null,
              product.purity ?? null,
              product.gender ?? null,
              product.stone ?? null,
              product.style ?? null,
              product.diamond_type ?? null,
              JSON.stringify(product.occasions ?? []),
              searchText,
              productId,
            ],
          );
          console.log(`  ↻ Updated product: ${product.name}`);
        } else {
          productId = crypto.randomUUID();
          await conn.execute(
            `INSERT INTO products (
               id, name, slug, category_id, price, metal, purity, gender, stone,
               style, diamond_type, occasions, description, tags, search_text,
               featured, best_seller, is_new, status, stock_status
             ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 0, 0, 1, 'published', 'in_stock')`,
            [
              productId,
              product.name,
              product.slug,
              cat.id,
              product.metal ?? null,
              product.purity ?? null,
              product.gender ?? null,
              product.stone ?? null,
              product.style ?? null,
              product.diamond_type ?? null,
              JSON.stringify(product.occasions ?? []),
              `${product.name} from Shri Riddhi Siddhi Jewellers.`,
              searchText,
            ],
          );
          console.log(`  ✓ Created product: ${product.name}`);
        }

        const src = path.join(IMAGE_DIR, product.file);
        const storagePath = `products/${product.file}`;
        const dest = path.join(MEDIA_OUT_DIR, product.file);
        const buf = await fs.readFile(src);
        await fs.writeFile(dest, buf);
        const url = `/api/public/media/${storagePath}`;

        await conn.execute("DELETE FROM product_images WHERE product_id = ?", [productId]);
        await conn.execute(
          "INSERT INTO product_images (id, product_id, url, storage_path, alt, sort_order) VALUES (?, ?, ?, ?, ?, 0)",
          [crypto.randomUUID(), productId, url, storagePath, product.name],
        );

        await conn.execute(
          `INSERT IGNORE INTO media (id, bucket, path, url, file_name, mime_type, size_bytes, kind)
           VALUES (?, 'media', ?, ?, ?, 'image/jpeg', ?, 'product')`,
          [crypto.randomUUID(), storagePath, url, product.file, buf.length],
        );
      }
      console.log("✓ Demo products and images seeded into MySQL & storage/media/products/");
    }

    console.log("\nMySQL setup complete!");
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error("MySQL setup failed:", err);
  process.exit(1);
});

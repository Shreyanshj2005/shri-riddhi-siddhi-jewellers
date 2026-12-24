import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";
import { createClient } from "@supabase/supabase-js";

const MEDIA_DIR = path.resolve(process.cwd(), "storage", "media");
const SCHEMA_FILE = path.resolve(process.cwd(), "db", "mysql", "001_schema.sql");

function reqEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

function toDatetime(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 23).replace("T", " ");
}

function toDate(value) {
  if (!value) return null;
  const s = String(value);
  const m = s.match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : null;
}

function toJson(value, fallback = null) {
  if (value === undefined || value === null) return fallback === null ? null : JSON.stringify(fallback);
  return JSON.stringify(value);
}

function toBool(value, fallback = 0) {
  if (value === undefined || value === null) return fallback;
  return value ? 1 : 0;
}

function toNum(value, fallback = null) {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

async function fetchAllRows(supabase, table) {
  const pageSize = 1000;
  const all = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .range(from, from + pageSize - 1);

    if (error) {
      console.warn(`[skip] table "${table}" read error: ${error.message}`);
      return null;
    }

    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

async function upsertRows(conn, table, columns, rows, primaryKeys) {
  if (!rows || rows.length === 0) {
    console.log(`  - ${table}: 0 rows`);
    return;
  }

  const colSql = columns.map((c) => `\`${c}\``).join(", ");
  const placeholders = columns.map(() => "?").join(", ");
  const updateCols = columns.filter((c) => !primaryKeys.includes(c));
  const updateSql = updateCols.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(", ");
  const sql = `INSERT INTO \`${table}\` (${colSql}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updateSql}`;

  for (const row of rows) {
    const values = columns.map((c) => (row[c] === undefined ? null : row[c]));
    await conn.execute(sql, values);
  }

  console.log(`  - ${table}: ${rows.length} rows migrated`);
}

async function runSchema(conn) {
  const sql = await fs.readFile(SCHEMA_FILE, "utf8");
  await conn.query(sql);
  console.log("Schema applied from db/mysql/001_schema.sql");
}

async function downloadMediaFiles(supabase, mediaRows, productImageRows) {
  const paths = new Set();
  for (const m of mediaRows ?? []) {
    if (m.path) paths.add(m.path);
  }
  for (const img of productImageRows ?? []) {
    if (img.storage_path) paths.add(img.storage_path);
  }

  if (paths.size === 0) {
    console.log("  - media files: 0 files to download");
    return;
  }

  let ok = 0;
  let skipped = 0;
  let failed = 0;

  for (const storagePath of paths) {
    const clean = String(storagePath).replace(/^\/+/, "");
    if (!clean || clean.includes("..")) continue;

    const target = path.join(MEDIA_DIR, ...clean.split("/"));
    try {
      await fs.access(target);
      skipped++;
      continue;
    } catch {
      // file does not exist locally yet
    }

    const { data, error } = await supabase.storage.from("media").download(clean);
    if (error || !data) {
      failed++;
      console.warn(`    [warn] failed to download ${clean}: ${error?.message ?? "no data"}`);
      continue;
    }

    await fs.mkdir(path.dirname(target), { recursive: true });
    const buf = Buffer.from(await data.arrayBuffer());
    await fs.writeFile(target, buf);
    ok++;
  }

  console.log(`  - media files: ${ok} downloaded, ${skipped} already existed, ${failed} failed`);
}

async function main() {
  const supabase = createClient(
    reqEnv("SUPABASE_URL"),
    reqEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const conn = await mysql.createConnection({
    host: reqEnv("MYSQL_HOST"),
    port: Number(process.env.MYSQL_PORT || 3306),
    user: reqEnv("MYSQL_USER"),
    password: reqEnv("MYSQL_PASSWORD"),
    database: reqEnv("MYSQL_DATABASE"),
    multipleStatements: true,
    charset: "utf8mb4",
  });

  try {
    console.log("Connected to MySQL:", process.env.MYSQL_HOST, process.env.MYSQL_DATABASE);
    await runSchema(conn);

    // Disable FK checks during bulk migration so self-references / legacy rows succeed cleanly
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");

    console.log("\n1) Migrating Supabase Auth users...");
    const authUsers = [];
    let page = 1;
    while (true) {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) {
        console.warn(`[warn] auth.admin.listUsers failed: ${error.message}`);
        break;
      }
      const batch = data?.users ?? [];
      authUsers.push(...batch);
      if (batch.length < 1000) break;
      page++;
    }

    await upsertRows(
      conn,
      "users",
      ["id", "email", "password_hash", "full_name", "phone", "email_verified", "created_at", "updated_at"],
      authUsers
        .filter((u) => u.email)
        .map((u) => ({
          id: u.id,
          email: u.email.toLowerCase(),
          password_hash: null,
          full_name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? null,
          phone: u.phone || u.user_metadata?.phone || null,
          email_verified: u.email_confirmed_at ? 1 : 0,
          created_at: toDatetime(u.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(u.updated_at) ?? toDatetime(new Date()),
        })),
      ["id"],
    );

    console.log("\n2) Migrating database tables...");

    const userRoles = await fetchAllRows(supabase, "user_roles");
    if (userRoles) {
      await upsertRows(
        conn,
        "user_roles",
        ["id", "user_id", "role", "created_at"],
        userRoles.map((r) => ({
          id: r.id,
          user_id: r.user_id,
          role: r.role,
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const adminInvites = await fetchAllRows(supabase, "admin_invites");
    if (adminInvites) {
      await upsertRows(
        conn,
        "admin_invites",
        ["email", "invited_by", "created_at"],
        adminInvites.map((r) => ({
          email: String(r.email).toLowerCase(),
          invited_by: r.invited_by ?? null,
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
        })),
        ["email"],
      );
    }

    const profiles = await fetchAllRows(supabase, "profiles");
    if (profiles) {
      await upsertRows(
        conn,
        "profiles",
        ["id", "full_name", "phone", "created_at", "updated_at"],
        profiles.map((r) => ({
          id: r.id,
          full_name: r.full_name ?? null,
          phone: r.phone ?? null,
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const customerProfiles = await fetchAllRows(supabase, "customer_profiles");
    if (customerProfiles) {
      await upsertRows(
        conn,
        "customer_profiles",
        ["id", "full_name", "phone", "email", "created_at", "updated_at"],
        customerProfiles.map((r) => ({
          id: r.id,
          full_name: r.full_name ?? null,
          phone: r.phone ?? null,
          email: r.email ? String(r.email).toLowerCase() : null,
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const categories = await fetchAllRows(supabase, "categories");
    if (categories) {
      await upsertRows(
        conn,
        "categories",
        [
          "id", "name", "slug", "group", "parent_id", "description", "image_url",
          "sort_order", "is_active", "show_in_catalog", "catalog_image_url",
          "catalog_layout", "catalog_sort_order", "created_at", "updated_at",
        ],
        categories.map((r) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          group: r.group ?? "type",
          parent_id: r.parent_id ?? null,
          description: r.description ?? null,
          image_url: r.image_url ?? null,
          sort_order: toNum(r.sort_order, 0),
          is_active: toBool(r.is_active, 1),
          show_in_catalog: toBool(r.show_in_catalog, 1),
          catalog_image_url: r.catalog_image_url ?? null,
          catalog_layout: r.catalog_layout ?? "standard",
          catalog_sort_order: toNum(r.catalog_sort_order, 0),
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const collections = await fetchAllRows(supabase, "collections");
    if (collections) {
      await upsertRows(
        conn,
        "collections",
        ["id", "name", "slug", "kind", "description", "image_url", "sort_order", "is_active", "created_at", "updated_at"],
        collections.map((r) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          kind: r.kind ?? "collection",
          description: r.description ?? null,
          image_url: r.image_url ?? null,
          sort_order: toNum(r.sort_order, 0),
          is_active: toBool(r.is_active, 1),
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const products = await fetchAllRows(supabase, "products");
    if (products) {
      await upsertRows(
        conn,
        "products",
        [
          "id", "name", "slug", "sku", "category_id", "subcategory_id",
          "price", "original_price", "discount_pct", "offer_label",
          "metal", "purity", "gender", "stone", "occasions", "style",
          "diamond_type", "diamond_shape", "diamond_carat", "diamond_colour",
          "diamond_clarity", "cut", "certification", "num_stones",
          "total_diamond_weight", "product_weight", "pricing_mode",
          "making_charges", "stone_charges", "ring_sizes", "description",
          "tags", "featured", "best_seller", "is_new", "status", "stock_status",
          "popularity", "sales_count", "rating", "seo_title", "seo_description",
          "search_text", "deleted_at", "created_by", "updated_by", "created_at", "updated_at",
        ],
        products.map((r) => {
          const price = toNum(r.price, 0);
          const orig = toNum(r.original_price, null);
          const discountPct =
            orig !== null && orig > price && orig > 0
              ? Math.round(((orig - price) / orig) * 100)
              : toNum(r.discount_pct, 0);
          return {
            id: r.id,
            name: r.name,
            slug: r.slug,
            sku: r.sku ?? null,
            category_id: r.category_id ?? null,
            subcategory_id: r.subcategory_id ?? null,
            price,
            original_price: orig,
            discount_pct: discountPct,
            offer_label: r.offer_label ?? null,
            metal: r.metal ?? null,
            purity: r.purity ?? null,
            gender: r.gender ?? null,
            stone: r.stone ?? null,
            occasions: toJson(r.occasions ?? [], []),
            style: r.style ?? null,
            diamond_type: r.diamond_type ?? null,
            diamond_shape: r.diamond_shape ?? null,
            diamond_carat: toNum(r.diamond_carat, null),
            diamond_colour: r.diamond_colour ?? null,
            diamond_clarity: r.diamond_clarity ?? null,
            cut: r.cut ?? null,
            certification: r.certification ?? null,
            num_stones: r.num_stones ?? null,
            total_diamond_weight: toNum(r.total_diamond_weight, null),
            product_weight: toNum(r.product_weight, null),
            pricing_mode: r.pricing_mode ?? "manual",
            making_charges: toNum(r.making_charges, 0),
            stone_charges: toNum(r.stone_charges, 0),
            ring_sizes: toJson(r.ring_sizes ?? null, null),
            description: r.description ?? null,
            tags: toJson(r.tags ?? [], []),
            featured: toBool(r.featured, 0),
            best_seller: toBool(r.best_seller, 0),
            is_new: toBool(r.is_new, 0),
            status: r.status ?? "draft",
            stock_status: r.stock_status ?? "in_stock",
            popularity: toNum(r.popularity, 0),
            sales_count: toNum(r.sales_count, 0),
            rating: toNum(r.rating, 5),
            seo_title: r.seo_title ?? null,
            seo_description: r.seo_description ?? null,
            search_text: r.search_text ?? null,
            deleted_at: toDatetime(r.deleted_at),
            created_by: r.created_by ?? null,
            updated_by: r.updated_by ?? null,
            created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
            updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
          };
        }),
        ["id"],
      );
    }

    const productImages = await fetchAllRows(supabase, "product_images");
    if (productImages) {
      await upsertRows(
        conn,
        "product_images",
        ["id", "product_id", "url", "storage_path", "alt", "sort_order", "created_at"],
        productImages.map((r) => ({
          id: r.id,
          product_id: r.product_id,
          url: r.url,
          storage_path: r.storage_path ?? null,
          alt: r.alt ?? null,
          sort_order: toNum(r.sort_order, 0),
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const productCollections = await fetchAllRows(supabase, "product_collections");
    if (productCollections) {
      await upsertRows(
        conn,
        "product_collections",
        ["product_id", "collection_id", "sort_order"],
        productCollections.map((r) => ({
          product_id: r.product_id,
          collection_id: r.collection_id,
          sort_order: toNum(r.sort_order, 0),
        })),
        ["product_id", "collection_id"],
      );
    }

    const rates = await fetchAllRows(supabase, "rates");
    if (rates) {
      await upsertRows(
        conn,
        "rates",
        ["key", "label", "unit", "current_rate", "previous_rate", "notes", "sort_order", "source", "source_updated_at", "updated_by", "updated_at"],
        rates.map((r) => ({
          key: r.key,
          label: r.label,
          unit: r.unit ?? "per gram",
          current_rate: toNum(r.current_rate, null),
          previous_rate: toNum(r.previous_rate, null),
          notes: r.notes ?? null,
          sort_order: toNum(r.sort_order, 0),
          source: r.source ?? null,
          source_updated_at: toDatetime(r.source_updated_at),
          updated_by: r.updated_by ?? null,
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["key"],
      );
    }

    const offers = await fetchAllRows(supabase, "offers");
    if (offers) {
      await upsertRows(
        conn,
        "offers",
        ["id", "title", "description", "badge", "image_url", "link", "is_active", "starts_at", "ends_at", "sort_order", "created_at", "updated_at"],
        offers.map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description ?? null,
          badge: r.badge ?? null,
          image_url: r.image_url ?? null,
          link: r.link ?? null,
          is_active: toBool(r.is_active, 1),
          starts_at: toDatetime(r.starts_at),
          ends_at: toDatetime(r.ends_at),
          sort_order: toNum(r.sort_order, 0),
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const reviews = await fetchAllRows(supabase, "reviews");
    if (reviews) {
      await upsertRows(
        conn,
        "reviews",
        ["id", "customer_name", "rating", "review_text", "source", "review_date", "is_visible", "is_featured", "sort_order", "created_at", "updated_at"],
        reviews.map((r) => ({
          id: r.id,
          customer_name: r.customer_name,
          rating: toNum(r.rating, 5),
          review_text: r.review_text,
          source: r.source ?? "Google",
          review_date: toDate(r.review_date),
          is_visible: toBool(r.is_visible, 1),
          is_featured: toBool(r.is_featured, 0),
          sort_order: toNum(r.sort_order, 0),
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const homepageSections = await fetchAllRows(supabase, "homepage_sections");
    if (homepageSections) {
      await upsertRows(
        conn,
        "homepage_sections",
        ["key", "title", "subtitle", "is_visible", "sort_order", "config", "updated_at"],
        homepageSections.map((r) => ({
          key: r.key,
          title: r.title,
          subtitle: r.subtitle ?? null,
          is_visible: toBool(r.is_visible, 1),
          sort_order: toNum(r.sort_order, 0),
          config: toJson(r.config ?? {}, {}),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["key"],
      );
    }

    const media = await fetchAllRows(supabase, "media");
    if (media) {
      await upsertRows(
        conn,
        "media",
        ["id", "bucket", "path", "url", "file_name", "mime_type", "size_bytes", "kind", "created_by", "created_at"],
        media.map((r) => ({
          id: r.id,
          bucket: r.bucket ?? "media",
          path: r.path,
          url: r.url,
          file_name: r.file_name,
          mime_type: r.mime_type ?? null,
          size_bytes: toNum(r.size_bytes, null),
          kind: r.kind ?? "other",
          created_by: r.created_by ?? null,
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const settings = await fetchAllRows(supabase, "settings");
    if (settings) {
      await upsertRows(
        conn,
        "settings",
        ["key", "value", "is_public", "updated_at"],
        settings.map((r) => ({
          key: r.key,
          value: toJson(r.value ?? {}, {}),
          is_public: toBool(r.is_public, 1),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["key"],
      );
    }

    const orders = await fetchAllRows(supabase, "orders");
    if (orders) {
      await upsertRows(
        conn,
        "orders",
        [
          "id", "order_number", "customer_id", "user_id",
          "customer_name", "customer_email", "customer_phone",
          "shipping_address", "shipping_city", "shipping_state", "shipping_pincode",
          "subtotal", "shipping_charge", "discount", "total_amount",
          "payment_method", "payment_status", "order_status",
          "coupon_code", "coupon_discount",
          "razorpay_order_id", "razorpay_payment_id", "razorpay_signature",
          "created_at", "updated_at",
        ],
        orders.map((r) => ({
          id: r.id,
          order_number: r.order_number,
          customer_id: r.customer_id ?? null,
          user_id: r.user_id ?? null,
          customer_name: r.customer_name,
          customer_email: r.customer_email ?? null,
          customer_phone: r.customer_phone,
          shipping_address: r.shipping_address,
          shipping_city: r.shipping_city ?? null,
          shipping_state: r.shipping_state ?? null,
          shipping_pincode: r.shipping_pincode ?? null,
          subtotal: toNum(r.subtotal, 0),
          shipping_charge: toNum(r.shipping_charge, 0),
          discount: toNum(r.discount, 0),
          total_amount: toNum(r.total_amount, 0),
          payment_method: r.payment_method ?? "razorpay",
          payment_status: r.payment_status ?? "pending",
          order_status: r.order_status ?? "pending",
          coupon_code: r.coupon_code ?? null,
          coupon_discount: toNum(r.coupon_discount, 0),
          razorpay_order_id: r.razorpay_order_id ?? null,
          razorpay_payment_id: r.razorpay_payment_id ?? null,
          razorpay_signature: r.razorpay_signature ?? null,
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const orderItems = await fetchAllRows(supabase, "order_items");
    if (orderItems) {
      await upsertRows(
        conn,
        "order_items",
        ["id", "order_id", "product_id", "product_name", "product_slug", "quantity", "unit_price", "total_price", "product_image", "ring_size", "created_at"],
        orderItems.map((r) => ({
          id: r.id,
          order_id: r.order_id,
          product_id: r.product_id ?? null,
          product_name: r.product_name,
          product_slug: r.product_slug ?? null,
          quantity: toNum(r.quantity, 1),
          unit_price: toNum(r.unit_price, 0),
          total_price: toNum(r.total_price, 0),
          product_image: r.product_image ?? null,
          ring_size: r.ring_size ?? null,
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const coupons = await fetchAllRows(supabase, "coupons");
    if (coupons) {
      await upsertRows(
        conn,
        "coupons",
        ["id", "code", "description", "discount_type", "discount_value", "min_order_value", "max_discount", "usage_limit", "used_count", "active", "starts_at", "expires_at", "created_at", "updated_at"],
        coupons.map((r) => ({
          id: r.id,
          code: r.code,
          description: r.description ?? null,
          discount_type: r.discount_type ?? "percentage",
          discount_value: toNum(r.discount_value, 0),
          min_order_value: toNum(r.min_order_value, 0),
          max_discount: toNum(r.max_discount, null),
          usage_limit: toNum(r.usage_limit, null),
          used_count: toNum(r.used_count, 0),
          active: toBool(r.active, 1),
          starts_at: toDatetime(r.starts_at),
          expires_at: toDatetime(r.expires_at),
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const couponRedemptions = await fetchAllRows(supabase, "coupon_redemptions");
    if (couponRedemptions) {
      await upsertRows(
        conn,
        "coupon_redemptions",
        ["id", "coupon_id", "order_id", "customer_email", "customer_phone", "discount_amount", "created_at"],
        couponRedemptions.map((r) => ({
          id: r.id,
          coupon_id: r.coupon_id,
          order_id: r.order_id,
          customer_email: r.customer_email ?? null,
          customer_phone: r.customer_phone ?? null,
          discount_amount: toNum(r.discount_amount, 0),
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const enquiries = await fetchAllRows(supabase, "enquiries");
    if (enquiries) {
      await upsertRows(
        conn,
        "enquiries",
        ["id", "product_id", "product_name", "customer_name", "customer_email", "customer_address", "customer_city", "customer_state", "customer_pincode", "phone", "message", "channel", "status", "cart_items", "created_at", "updated_at"],
        enquiries.map((r) => ({
          id: r.id,
          product_id: r.product_id ?? null,
          product_name: r.product_name ?? null,
          customer_name: r.customer_name,
          customer_email: r.customer_email ?? null,
          customer_address: r.customer_address ?? null,
          customer_city: r.customer_city ?? null,
          customer_state: r.customer_state ?? null,
          customer_pincode: r.customer_pincode ?? null,
          phone: r.phone,
          message: r.message ?? null,
          channel: r.channel ?? "website",
          status: r.status ?? "new",
          cart_items: toJson(r.cart_items ?? [], []),
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
          updated_at: toDatetime(r.updated_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    const auditLogs = await fetchAllRows(supabase, "audit_logs");
    if (auditLogs) {
      await upsertRows(
        conn,
        "audit_logs",
        ["id", "actor_id", "action", "entity", "entity_id", "details", "created_at"],
        auditLogs.map((r) => ({
          id: r.id,
          actor_id: r.actor_id ?? null,
          action: r.action,
          entity: r.entity,
          entity_id: r.entity_id ?? null,
          details: toJson(r.details ?? {}, {}),
          created_at: toDatetime(r.created_at) ?? toDatetime(new Date()),
        })),
        ["id"],
      );
    }

    await conn.query("SET FOREIGN_KEY_CHECKS = 1");

    console.log("\n3) Downloading media files from Supabase Storage -> storage/media...");
    await downloadMediaFiles(supabase, media, productImages);

    console.log("\nMigration complete!");
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});

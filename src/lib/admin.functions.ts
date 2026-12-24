import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireAuth } from "./auth.middleware";
import { claimUserAdmin, isUserAdmin, logAuditEvent } from "./auth.server";
import { sendEnquiryNotificationEmail } from "./mailer.server";
import {
  mapCategory,
  mapCollection,
  mapProductFullBase,
  mapProductImage,
} from "./catalog.server";
import {
  buildSearchText,
  computeDiscountPct,
  dbExecute,
  dbQuery,
  dbQueryOne,
  parseJson,
  placeholders,
  toBool,
  toIsoString,
  toMysqlDatetime,
  toNullableDateString,
  toNullableIso,
  toNullableNum,
  toNum,
} from "./db.server";
import { removeMediaFiles, saveMediaFile } from "./media.server";
import type {
  Category,
  Collection,
  Enquiry,
  HomepageSection,
  Json,
  Media,
  Offer,
  ProductFull,
  Rate,
  Review,
  Setting,
} from "./types";

/* ------------ mappers ------------ */

function mapRate(row: Record<string, unknown>): Rate {
  return {
    key: String(row.key),
    label: String(row.label),
    unit: String(row.unit ?? "per gram"),
    current_rate: toNullableNum(row.current_rate),
    previous_rate: toNullableNum(row.previous_rate),
    notes: (row.notes as string | null) ?? null,
    sort_order: toNum(row.sort_order, 0),
    source: (row.source as string | null) ?? null,
    source_updated_at: toNullableIso(row.source_updated_at),
    updated_by: (row.updated_by as string | null) ?? null,
    updated_at: toIsoString(row.updated_at),
  };
}

function mapOffer(row: Record<string, unknown>): Offer {
  return {
    id: String(row.id),
    title: String(row.title),
    description: (row.description as string | null) ?? null,
    badge: (row.badge as string | null) ?? null,
    image_url: (row.image_url as string | null) ?? null,
    link: (row.link as string | null) ?? null,
    is_active: toBool(row.is_active),
    starts_at: toNullableIso(row.starts_at),
    ends_at: toNullableIso(row.ends_at),
    sort_order: toNum(row.sort_order, 0),
    created_at: toIsoString(row.created_at),
    updated_at: toIsoString(row.updated_at),
  };
}

function mapReview(row: Record<string, unknown>): Review {
  return {
    id: String(row.id),
    customer_name: String(row.customer_name),
    rating: toNum(row.rating, 5),
    review_text: String(row.review_text),
    source: (row.source as string | null) ?? "Google",
    review_date: toNullableDateString(row.review_date),
    is_visible: toBool(row.is_visible),
    is_featured: toBool(row.is_featured),
    sort_order: toNum(row.sort_order, 0),
    created_at: toIsoString(row.created_at),
    updated_at: toIsoString(row.updated_at),
  };
}

function mapSection(row: Record<string, unknown>): HomepageSection {
  return {
    key: String(row.key),
    title: String(row.title),
    subtitle: (row.subtitle as string | null) ?? null,
    is_visible: toBool(row.is_visible),
    sort_order: toNum(row.sort_order, 0),
    config: parseJson<Json>(row.config, {}),
    updated_at: toIsoString(row.updated_at),
  };
}

function mapSetting(row: Record<string, unknown>): Setting {
  return {
    key: String(row.key),
    value: parseJson<Json>(row.value, {}),
    is_public: toBool(row.is_public),
    updated_at: toIsoString(row.updated_at),
  };
}

function mapMedia(row: Record<string, unknown>): Media {
  return {
    id: String(row.id),
    bucket: String(row.bucket ?? "media"),
    path: String(row.path),
    url: String(row.url),
    file_name: String(row.file_name),
    mime_type: (row.mime_type as string | null) ?? null,
    size_bytes: toNullableNum(row.size_bytes),
    kind: String(row.kind ?? "other"),
    created_by: (row.created_by as string | null) ?? null,
    created_at: toIsoString(row.created_at),
  };
}

function mapEnquiry(row: Record<string, unknown>): Enquiry {
  return {
    id: String(row.id),
    product_id: (row.product_id as string | null) ?? null,
    product_name: (row.product_name as string | null) ?? null,
    customer_name: String(row.customer_name),
    customer_email: (row.customer_email as string | null) ?? null,
    customer_address: (row.customer_address as string | null) ?? null,
    customer_city: (row.customer_city as string | null) ?? null,
    customer_state: (row.customer_state as string | null) ?? null,
    customer_pincode: (row.customer_pincode as string | null) ?? null,
    phone: String(row.phone),
    message: (row.message as string | null) ?? null,
    channel: String(row.channel ?? "website"),
    status: String(row.status ?? "new"),
    cart_items: parseJson<Json>(row.cart_items, []),
    created_at: toIsoString(row.created_at),
    updated_at: toIsoString(row.updated_at),
  };
}

/* ------------ auth helpers ------------ */

async function assertAdmin(userId: string) {
  const ok = await isUserAdmin(userId);
  if (!ok) throw new Error("Forbidden: admin access required");
  return userId;
}

export const claimAdmin = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const ok = await claimUserAdmin(context.userId);
    return { isAdmin: ok };
  });

export const checkAdmin = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const ok = await isUserAdmin(context.userId);
    return { isAdmin: ok, userId: context.userId };
  });

export const adminGetAdmins = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const [admins, invites] = await Promise.all([
      dbQuery<Record<string, unknown>>(
        `SELECT r.user_id, r.role, r.created_at, u.email, u.full_name
         FROM user_roles r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE r.role = 'admin'
         ORDER BY r.created_at ASC`,
      ),
      dbQuery<Record<string, unknown>>("SELECT * FROM admin_invites ORDER BY created_at DESC"),
    ]);
    return {
      admins: admins.map((a) => ({
        user_id: String(a.user_id),
        role: String(a.role),
        created_at: toIsoString(a.created_at),
        email: (a.email as string | null) ?? null,
        full_name: (a.full_name as string | null) ?? null,
      })),
      invites: invites.map((inv) => ({
        email: String(inv.email),
        invited_by: (inv.invited_by as string | null) ?? null,
        created_at: toIsoString(inv.created_at),
      })),
    };
  });

/* ------------ dashboard ------------ */

export const getAdminDashboard = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);

    const countOf = async (sql: string) => {
      const row = await dbQueryOne<{ c: number }>(sql);
      return Number(row?.c ?? 0);
    };

    const [
      published,
      drafts,
      hidden,
      outOfStock,
      trashed,
      enquiries,
      newEnquiries,
      reviews,
      media,
      recentEnquiryRows,
      recentProductRows,
      auditRows,
      rateRows,
    ] = await Promise.all([
      countOf("SELECT COUNT(*) AS c FROM products WHERE status = 'published' AND deleted_at IS NULL"),
      countOf("SELECT COUNT(*) AS c FROM products WHERE status = 'draft' AND deleted_at IS NULL"),
      countOf("SELECT COUNT(*) AS c FROM products WHERE status = 'hidden' AND deleted_at IS NULL"),
      countOf("SELECT COUNT(*) AS c FROM products WHERE stock_status = 'out_of_stock' AND deleted_at IS NULL"),
      countOf("SELECT COUNT(*) AS c FROM products WHERE deleted_at IS NOT NULL"),
      countOf("SELECT COUNT(*) AS c FROM enquiries"),
      countOf("SELECT COUNT(*) AS c FROM enquiries WHERE status = 'new'"),
      countOf("SELECT COUNT(*) AS c FROM reviews"),
      countOf("SELECT COUNT(*) AS c FROM media"),
      dbQuery<Record<string, unknown>>("SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 6"),
      dbQuery<Record<string, unknown>>(
        `SELECT id, name, slug, sku, price, original_price, status, stock_status, featured, best_seller, is_new, updated_at, deleted_at
         FROM products
         ORDER BY updated_at DESC
         LIMIT 20`,
      ),
      dbQuery<Record<string, unknown>>("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 10"),
      dbQuery<Record<string, unknown>>("SELECT * FROM rates ORDER BY sort_order ASC"),
    ]);

    const productIds = recentProductRows.map((p) => String(p.id));
    const imagesByProduct = new Map<string, { url: string; sort_order: number }[]>();
    if (productIds.length > 0) {
      const imgs = await dbQuery<Record<string, unknown>>(
        `SELECT product_id, url, sort_order FROM product_images WHERE product_id IN (${placeholders(productIds.length)}) ORDER BY sort_order ASC`,
        productIds,
      );
      for (const img of imgs) {
        const pid = String(img.product_id);
        const list = imagesByProduct.get(pid) ?? [];
        list.push({ url: String(img.url), sort_order: toNum(img.sort_order, 0) });
        imagesByProduct.set(pid, list);
      }
    }

    return {
      stats: { published, drafts, hidden, outOfStock, trashed, enquiries, newEnquiries, reviews, media },
      recentEnquiries: recentEnquiryRows.map(mapEnquiry),
      recentProducts: recentProductRows.map((p) => ({
        id: String(p.id),
        name: String(p.name),
        slug: String(p.slug),
        sku: (p.sku as string | null) ?? null,
        price: toNum(p.price, 0),
        original_price: toNullableNum(p.original_price),
        status: String(p.status ?? "draft"),
        stock_status: String(p.stock_status ?? "in_stock"),
        featured: toBool(p.featured),
        best_seller: toBool(p.best_seller),
        is_new: toBool(p.is_new),
        updated_at: toIsoString(p.updated_at),
        deleted_at: toNullableIso(p.deleted_at),
        images: imagesByProduct.get(String(p.id)) ?? [],
      })),
      audit: auditRows.map((a) => ({
        id: String(a.id),
        actor_id: (a.actor_id as string | null) ?? null,
        action: String(a.action),
        entity: String(a.entity),
        entity_id: (a.entity_id as string | null) ?? null,
        details: parseJson<Json>(a.details, {}),
        created_at: toIsoString(a.created_at),
      })),
      rates: rateRows.map(mapRate),
    };
  });

/* ------------ products ------------ */

export const adminListProducts = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    (i: { q?: string; status?: string; category?: string; trash?: boolean; page?: number }) => i ?? {},
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);

    const size = 30;
    const page = data.page ?? 1;
    const offset = Math.max(0, (page - 1) * size);

    const where: string[] = [];
    const params: unknown[] = [];

    if (data.q?.trim()) {
      const search = `%${data.q.trim().toLowerCase()}%`;
      where.push("(LOWER(p.name) LIKE ? OR LOWER(COALESCE(p.sku, '')) LIKE ? OR LOWER(p.slug) LIKE ?)");
      params.push(search, search, search);
    }

    if (data.status && data.status !== "all") {
      where.push("p.status = ?");
      params.push(data.status);
    }

    if (data.trash) {
      where.push("p.deleted_at IS NOT NULL");
    } else {
      where.push("p.deleted_at IS NULL");
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [countRow, rows] = await Promise.all([
      dbQueryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM products p ${whereSql}`, params),
      dbQuery<Record<string, unknown>>(
        `SELECT p.id, p.name, p.slug, p.sku, p.price, p.original_price, p.status, p.stock_status,
                p.featured, p.best_seller, p.is_new, p.updated_at, p.deleted_at,
                c.id AS cat_id, c.name AS cat_name, c.slug AS cat_slug
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         ${whereSql}
         ORDER BY p.updated_at DESC
         LIMIT ${size} OFFSET ${offset}`,
        params,
      ),
    ]);

    const total = Number(countRow?.c ?? 0);
    if (rows.length === 0) {
      return { items: [], total, page, pageSize: size };
    }

    const productIds = rows.map((r) => String(r.id));
    const imageRows = await dbQuery<Record<string, unknown>>(
      `SELECT * FROM product_images WHERE product_id IN (${placeholders(productIds.length)}) ORDER BY sort_order ASC`,
      productIds,
    );

    const imagesByProduct = new Map<string, ReturnType<typeof mapProductImage>[]>();
    for (const img of imageRows) {
      const mapped = mapProductImage(img);
      const list = imagesByProduct.get(mapped.product_id) ?? [];
      list.push(mapped);
      imagesByProduct.set(mapped.product_id, list);
    }

    const items = rows.map((p) => ({
      id: String(p.id),
      name: String(p.name),
      slug: String(p.slug),
      sku: (p.sku as string | null) ?? null,
      price: toNum(p.price, 0),
      original_price: toNullableNum(p.original_price),
      status: String(p.status ?? "draft"),
      stock_status: String(p.stock_status ?? "in_stock"),
      featured: toBool(p.featured),
      best_seller: toBool(p.best_seller),
      is_new: toBool(p.is_new),
      updated_at: toIsoString(p.updated_at),
      deleted_at: toNullableIso(p.deleted_at),
      category: p.cat_id
        ? { id: String(p.cat_id), name: String(p.cat_name), slug: String(p.cat_slug) }
        : null,
      images: imagesByProduct.get(String(p.id)) ?? [],
    }));

    return { items, total, page, pageSize: size };
  });

export const adminGetProduct = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);

    const row = await dbQueryOne<Record<string, unknown>>(
      "SELECT * FROM products WHERE id = ? LIMIT 1",
      [data.id],
    );
    if (!row) throw new Error("Product not found");

    const [imageRows, colRows, catRows] = await Promise.all([
      dbQuery<Record<string, unknown>>(
        "SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC",
        [data.id],
      ),
      dbQuery<{ collection_id: string }>(
        "SELECT collection_id FROM product_collections WHERE product_id = ?",
        [data.id],
      ),
      dbQuery<Record<string, unknown>>(
        "SELECT id, name, slug FROM categories WHERE id IN (?, ?)",
        [row.category_id ?? "", row.subcategory_id ?? ""],
      ),
    ]);

    const catMap = new Map(
      catRows.map((c) => [String(c.id), { id: String(c.id), name: String(c.name), slug: String(c.slug) }]),
    );

    const base = mapProductFullBase(row);
    const product: ProductFull = {
      ...base,
      images: imageRows.map(mapProductImage),
      category: base.category_id ? catMap.get(base.category_id) ?? null : null,
      subcategory: base.subcategory_id ? catMap.get(base.subcategory_id) ?? null : null,
      collections: [],
    };

    return {
      product,
      collectionIds: colRows.map((c) => String(c.collection_id)),
    };
  });

export interface ProductPayload {
  id?: string;
  name: string; slug: string; sku?: string | null;
  category_id?: string | null; subcategory_id?: string | null;
  price: number; original_price?: number | null; offer_label?: string | null;
  metal?: string | null; purity?: string | null; gender?: string | null; stone?: string | null;
  occasions: string[]; style?: string | null;
  diamond_type?: string | null; diamond_shape?: string | null; diamond_carat?: number | null;
  diamond_colour?: string | null; diamond_clarity?: string | null; cut?: string | null;
  certification?: string | null; num_stones?: string | null; total_diamond_weight?: number | null;
  product_weight?: number | null;
  ring_sizes?: string[] | null;
  description?: string | null; tags: string[];
  featured: boolean; best_seller: boolean; is_new: boolean;
  status: string; stock_status: string;
  seo_title?: string | null; seo_description?: string | null;
  collectionIds: string[];
  images: { id?: string; url: string; storage_path?: string | null; alt?: string | null }[];
}

export const adminSaveProduct = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: ProductPayload) => {
    if (!i.name?.trim()) throw new Error("Product name is required");
    if (!i.slug?.trim()) throw new Error("Product link is required");
    if (i.price == null || i.price < 0) throw new Error("Price is required");
    return i;
  })
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const { id, collectionIds, images, ...fields } = data;

    const catIds = [fields.category_id, fields.subcategory_id].filter((v): v is string => !!v);
    let categoryName: string | null = null;
    let subcategoryName: string | null = null;
    if (catIds.length > 0) {
      const catRows = await dbQuery<{ id: string; name: string }>(
        `SELECT id, name FROM categories WHERE id IN (${placeholders(catIds.length)})`,
        catIds,
      );
      const map = new Map(catRows.map((c) => [c.id, c.name]));
      categoryName = fields.category_id ? map.get(fields.category_id) ?? null : null;
      subcategoryName = fields.subcategory_id ? map.get(fields.subcategory_id) ?? null : null;
    }

    const searchText = buildSearchText({
      name: fields.name,
      sku: fields.sku,
      metal: fields.metal,
      purity: fields.purity,
      gender: fields.gender,
      stone: fields.stone,
      diamond_type: fields.diamond_type,
      diamond_shape: fields.diamond_shape,
      style: fields.style,
      description: fields.description,
      tags: fields.tags,
      occasions: fields.occasions,
      categoryName,
      subcategoryName,
    });

    const discountPct = computeDiscountPct(Number(fields.price) || 0, fields.original_price ?? null);

    let productId = id;
    if (id) {
      const before = await dbQueryOne<{ price: number; status: string }>(
        "SELECT price, status FROM products WHERE id = ? LIMIT 1",
        [id],
      );

      await dbExecute(
        `UPDATE products SET
          name = ?, slug = ?, sku = ?, category_id = ?, subcategory_id = ?,
          price = ?, original_price = ?, offer_label = ?,
          metal = ?, purity = ?, gender = ?, stone = ?, occasions = ?, style = ?,
          diamond_type = ?, diamond_shape = ?, diamond_carat = ?, diamond_colour = ?,
          diamond_clarity = ?, cut = ?, certification = ?, num_stones = ?,
          total_diamond_weight = ?, product_weight = ?, ring_sizes = ?, description = ?, tags = ?,
          featured = ?, best_seller = ?, is_new = ?, status = ?, stock_status = ?,
          seo_title = ?, seo_description = ?, search_text = ?, updated_by = ?
         WHERE id = ?`,
        [
          fields.name,
          fields.slug,
          fields.sku ?? null,
          fields.category_id ?? null,
          fields.subcategory_id ?? null,
          Number(fields.price) || 0,
          fields.original_price ?? null,
          fields.offer_label ?? null,
          fields.metal ?? null,
          fields.purity ?? null,
          fields.gender ?? null,
          fields.stone ?? null,
          JSON.stringify(fields.occasions ?? []),
          fields.style ?? null,
          fields.diamond_type ?? null,
          fields.diamond_shape ?? null,
          fields.diamond_carat ?? null,
          fields.diamond_colour ?? null,
          fields.diamond_clarity ?? null,
          fields.cut ?? null,
          fields.certification ?? null,
          fields.num_stones ?? null,
          fields.total_diamond_weight ?? null,
          fields.product_weight ?? null,
          fields.ring_sizes ? JSON.stringify(fields.ring_sizes) : null,
          fields.description ?? null,
          JSON.stringify(fields.tags ?? []),
          fields.featured ? 1 : 0,
          fields.best_seller ? 1 : 0,
          fields.is_new ? 1 : 0,
          fields.status,
          fields.stock_status,
          fields.seo_title ?? null,
          fields.seo_description ?? null,
          searchText,
          context.userId,
          id,
        ],
      );

      if (before && Number(before.price) !== Number(fields.price)) {
        await logAuditEvent(context.userId, "price_change", "product", id, {
          from: before.price,
          to: fields.price,
        });
      }
      if (before && before.status !== fields.status) {
        await logAuditEvent(context.userId, "status_change", "product", id, {
          from: before.status,
          to: fields.status,
        });
      }
    } else {
      productId = crypto.randomUUID();
      await dbExecute(
        `INSERT INTO products (
          id, name, slug, sku, category_id, subcategory_id,
          price, original_price, offer_label,
          metal, purity, gender, stone, occasions, style,
          diamond_type, diamond_shape, diamond_carat, diamond_colour,
          diamond_clarity, cut, certification, num_stones,
          total_diamond_weight, product_weight, ring_sizes, description, tags,
          featured, best_seller, is_new, status, stock_status,
          seo_title, seo_description, search_text, created_by, updated_by
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        )`,
        [
          productId,
          fields.name,
          fields.slug,
          fields.sku ?? null,
          fields.category_id ?? null,
          fields.subcategory_id ?? null,
          Number(fields.price) || 0,
          fields.original_price ?? null,
          fields.offer_label ?? null,
          fields.metal ?? null,
          fields.purity ?? null,
          fields.gender ?? null,
          fields.stone ?? null,
          JSON.stringify(fields.occasions ?? []),
          fields.style ?? null,
          fields.diamond_type ?? null,
          fields.diamond_shape ?? null,
          fields.diamond_carat ?? null,
          fields.diamond_colour ?? null,
          fields.diamond_clarity ?? null,
          fields.cut ?? null,
          fields.certification ?? null,
          fields.num_stones ?? null,
          fields.total_diamond_weight ?? null,
          fields.product_weight ?? null,
          fields.ring_sizes ? JSON.stringify(fields.ring_sizes) : null,
          fields.description ?? null,
          JSON.stringify(fields.tags ?? []),
          fields.featured ? 1 : 0,
          fields.best_seller ? 1 : 0,
          fields.is_new ? 1 : 0,
          fields.status,
          fields.stock_status,
          fields.seo_title ?? null,
          fields.seo_description ?? null,
          searchText,
          context.userId,
          context.userId,
        ],
      );
      await logAuditEvent(context.userId, "create", "product", productId, { name: fields.name });
    }

    // Images: replace set, preserving order
    const existing = await dbQuery<{ id: string; storage_path: string | null }>(
      "SELECT id, storage_path FROM product_images WHERE product_id = ?",
      [productId!],
    );
    const keepIds = new Set(images.filter((i) => i.id).map((i) => i.id!));
    const removed = existing.filter((e) => !keepIds.has(e.id));

    if (removed.length > 0) {
      const removedIds = removed.map((r) => r.id);
      await dbExecute(
        `DELETE FROM product_images WHERE id IN (${placeholders(removedIds.length)})`,
        removedIds,
      );
      const paths = removed.map((r) => r.storage_path).filter((p): p is string => !!p);
      if (paths.length > 0) await removeMediaFiles(paths);
      await logAuditEvent(context.userId, "image_delete", "product", productId, {
        count: removed.length,
      });
    }

    for (const [i, img] of images.entries()) {
      if (img.id) {
        await dbExecute(
          "UPDATE product_images SET sort_order = ?, alt = ? WHERE id = ?",
          [i, img.alt ?? null, img.id],
        );
      } else {
        await dbExecute(
          "INSERT INTO product_images (id, product_id, url, storage_path, alt, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
          [crypto.randomUUID(), productId!, img.url, img.storage_path ?? null, img.alt ?? null, i],
        );
      }
    }

    await dbExecute("DELETE FROM product_collections WHERE product_id = ?", [productId!]);
    for (const [i, cid] of collectionIds.entries()) {
      await dbExecute(
        "INSERT INTO product_collections (product_id, collection_id, sort_order) VALUES (?, ?, ?)",
        [productId!, cid, i],
      );
    }

    return { id: productId!, slug: fields.slug };
  });

export const adminProductAction = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    (i: {
      id: string;
      action:
        | "trash"
        | "restore"
        | "delete_forever"
        | "duplicate"
        | "publish"
        | "hide"
        | "draft"
        | "out_of_stock"
        | "in_stock"
        | "toggle_featured"
        | "toggle_best"
        | "toggle_new";
    }) => i,
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const { id, action } = data;

    switch (action) {
      case "trash":
        await dbExecute("UPDATE products SET deleted_at = ? WHERE id = ?", [
          toMysqlDatetime(new Date()),
          id,
        ]);
        await logAuditEvent(context.userId, "trash", "product", id);
        break;
      case "restore":
        await dbExecute("UPDATE products SET deleted_at = NULL WHERE id = ?", [id]);
        break;
      case "delete_forever": {
        const imgs = await dbQuery<{ storage_path: string | null }>(
          "SELECT storage_path FROM product_images WHERE product_id = ?",
          [id],
        );
        const paths = imgs.map((i) => i.storage_path).filter((p): p is string => !!p);
        if (paths.length > 0) await removeMediaFiles(paths);
        await dbExecute("DELETE FROM products WHERE id = ?", [id]);
        await logAuditEvent(context.userId, "delete_forever", "product", id);
        break;
      }
      case "duplicate": {
        const p = await dbQueryOne<Record<string, unknown>>(
          "SELECT * FROM products WHERE id = ? LIMIT 1",
          [id],
        );
        if (!p) throw new Error("Product not found");
        const imgs = await dbQuery<Record<string, unknown>>(
          "SELECT url, storage_path, alt, sort_order FROM product_images WHERE product_id = ? ORDER BY sort_order ASC",
          [id],
        );
        const cols = await dbQuery<{ collection_id: string; sort_order: number }>(
          "SELECT collection_id, sort_order FROM product_collections WHERE product_id = ?",
          [id],
        );
        const suffix = Date.now().toString(36).slice(-4);
        const newId = crypto.randomUUID();
        await dbExecute(
          `INSERT INTO products (
            id, name, slug, sku, category_id, subcategory_id,
            price, original_price, offer_label,
            metal, purity, gender, stone, occasions, style,
            diamond_type, diamond_shape, diamond_carat, diamond_colour,
            diamond_clarity, cut, certification, num_stones,
            total_diamond_weight, product_weight, pricing_mode,
            making_charges, stone_charges, ring_sizes, description, tags,
            featured, best_seller, is_new, status, stock_status,
            seo_title, seo_description, search_text, created_by, updated_by
          ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?
          )`,
          [
            newId,
            `${String(p.name)} (Copy)`,
            `${String(p.slug)}-copy-${suffix}`,
            p.sku ? `${String(p.sku)}-C${suffix}` : null,
            p.category_id ?? null,
            p.subcategory_id ?? null,
            toNum(p.price, 0),
            toNullableNum(p.original_price),
            p.offer_label ?? null,
            p.metal ?? null,
            p.purity ?? null,
            p.gender ?? null,
            p.stone ?? null,
            typeof p.occasions === "string" ? p.occasions : JSON.stringify(p.occasions ?? []),
            p.style ?? null,
            p.diamond_type ?? null,
            p.diamond_shape ?? null,
            toNullableNum(p.diamond_carat),
            p.diamond_colour ?? null,
            p.diamond_clarity ?? null,
            p.cut ?? null,
            p.certification ?? null,
            p.num_stones ?? null,
            toNullableNum(p.total_diamond_weight),
            toNullableNum(p.product_weight),
            p.pricing_mode === "automatic" ? "automatic" : "fixed",
            toNum(p.making_charges, 0),
            toNum(p.stone_charges, 0),
            p.ring_sizes ? (typeof p.ring_sizes === "string" ? p.ring_sizes : JSON.stringify(p.ring_sizes)) : null,
            p.description ?? null,
            typeof p.tags === "string" ? p.tags : JSON.stringify(p.tags ?? []),
            toBool(p.featured) ? 1 : 0,
            toBool(p.best_seller) ? 1 : 0,
            toBool(p.is_new) ? 1 : 0,
            p.stock_status ?? "in_stock",
            p.seo_title ?? null,
            p.seo_description ?? null,
            p.search_text ?? null,
            context.userId,
            context.userId,
          ],
        );
        for (const img of imgs) {
          await dbExecute(
            "INSERT INTO product_images (id, product_id, url, storage_path, alt, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
            [
              crypto.randomUUID(),
              newId,
              String(img.url),
              (img.storage_path as string | null) ?? null,
              (img.alt as string | null) ?? null,
              toNum(img.sort_order, 0),
            ],
          );
        }
        for (const c of cols) {
          await dbExecute(
            "INSERT INTO product_collections (product_id, collection_id, sort_order) VALUES (?, ?, ?)",
            [newId, c.collection_id, toNum(c.sort_order, 0)],
          );
        }
        return { id: newId };
      }
      case "publish":
      case "hide":
      case "draft": {
        const nextStatus = action === "publish" ? "published" : action;
        await dbExecute("UPDATE products SET status = ? WHERE id = ?", [nextStatus, id]);
        await logAuditEvent(context.userId, "status_change", "product", id, { to: action });
        break;
      }
      case "out_of_stock":
      case "in_stock":
        await dbExecute("UPDATE products SET stock_status = ? WHERE id = ?", [action, id]);
        break;
      default: {
        const col =
          action === "toggle_featured"
            ? "featured"
            : action === "toggle_best"
              ? "best_seller"
              : "is_new";
        await dbExecute(`UPDATE products SET \`${col}\` = IF(\`${col}\` = 1, 0, 1) WHERE id = ?`, [id]);
      }
    }
    return { ok: true };
  });

/* ------------ media upload (local disk storage/media) ------------ */

export const adminUploadMedia = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { fileName: string; contentType: string; base64: string; kind?: string }) => {
    if (!i.base64) throw new Error("No file data");
    return i;
  })
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const bytes = new Uint8Array(Buffer.from(data.base64, "base64"));
    if (bytes.byteLength > 8 * 1024 * 1024) {
      throw new Error("Optimized file is larger than 8 MB. Please upload a smaller image/video.");
    }
    const safe = data.fileName.replace(/[^\w.-]/g, "_").slice(-80);
    const kind = data.kind ?? "product";
    const storagePath = `${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
    await saveMediaFile(storagePath, bytes);
    const url = `/api/public/media/${storagePath}`;
    await dbExecute(
      `INSERT INTO media (id, bucket, path, url, file_name, mime_type, size_bytes, kind, created_by)
       VALUES (?, 'media', ?, ?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        storagePath,
        url,
        safe,
        data.contentType,
        bytes.byteLength,
        kind,
        context.userId,
      ],
    );
    return { url, path: storagePath };
  });

export const adminListMedia = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { kind?: string }) => i ?? {})
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const rows = data.kind
      ? await dbQuery<Record<string, unknown>>(
          "SELECT * FROM media WHERE kind = ? ORDER BY created_at DESC LIMIT 300",
          [data.kind],
        )
      : await dbQuery<Record<string, unknown>>(
          "SELECT * FROM media ORDER BY created_at DESC LIMIT 300",
        );

    const usedImgs = await dbQuery<{ storage_path: string | null; product_name: string | null }>(
      `SELECT pi.storage_path, p.name AS product_name
       FROM product_images pi
       LEFT JOIN products p ON p.id = pi.product_id
       WHERE pi.storage_path IS NOT NULL`,
    );
    const usage = new Map<string, string>();
    for (const u of usedImgs) {
      if (u.storage_path && u.product_name) usage.set(u.storage_path, u.product_name);
    }
    return rows.map((row) => {
      const m = mapMedia(row);
      return { ...m, used_by: usage.get(m.path) ?? null };
    });
  });

export const adminDeleteMedia = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { id: string; path: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    await removeMediaFiles([data.path]);
    await dbExecute("DELETE FROM product_images WHERE storage_path = ?", [data.path]);
    await dbExecute("DELETE FROM media WHERE id = ?", [data.id]);
    await logAuditEvent(context.userId, "media_delete", "media", data.id, { path: data.path });
    return { ok: true };
  });

/* ------------ simple CRUD lookups ------------ */

export const adminGetLookups = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const [categories, collections] = await Promise.all([
      dbQuery<Record<string, unknown>>("SELECT * FROM categories ORDER BY sort_order ASC"),
      dbQuery<Record<string, unknown>>("SELECT * FROM collections ORDER BY kind ASC, sort_order ASC"),
    ]);
    return {
      categories: categories.map(mapCategory),
      collections: collections.map(mapCollection),
    };
  });

export const adminSaveCategory = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: Partial<Category> & { name: string; slug: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const id = data.id ?? crypto.randomUUID();
    if (data.id) {
      await dbExecute(
        `UPDATE categories SET
          name = ?, slug = ?, \`group\` = ?, parent_id = ?, description = ?,
          image_url = ?, sort_order = ?, is_active = ?, show_in_catalog = ?,
          catalog_image_url = ?, catalog_layout = ?, catalog_sort_order = ?
         WHERE id = ?`,
        [
          data.name,
          data.slug,
          data.group ?? "type",
          data.parent_id ?? null,
          data.description ?? null,
          data.image_url ?? null,
          data.sort_order ?? 0,
          data.is_active === false ? 0 : 1,
          data.show_in_catalog === false ? 0 : 1,
          data.catalog_image_url ?? null,
          data.catalog_layout ?? "standard",
          data.catalog_sort_order ?? 0,
          id,
        ],
      );
    } else {
      await dbExecute(
        `INSERT INTO categories
          (id, name, slug, \`group\`, parent_id, description, image_url, sort_order, is_active, show_in_catalog, catalog_image_url, catalog_layout, catalog_sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          data.name,
          data.slug,
          data.group ?? "type",
          data.parent_id ?? null,
          data.description ?? null,
          data.image_url ?? null,
          data.sort_order ?? 0,
          data.is_active === false ? 0 : 1,
          data.show_in_catalog === false ? 0 : 1,
          data.catalog_image_url ?? null,
          data.catalog_layout ?? "standard",
          data.catalog_sort_order ?? 0,
        ],
      );
    }
    return { ok: true };
  });

export const adminDeleteCategory = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    await dbExecute("DELETE FROM categories WHERE id = ?", [data.id]);
    return { ok: true };
  });

export const adminSaveCollection = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: Partial<Collection> & { name: string; slug: string; kind: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const id = data.id ?? crypto.randomUUID();
    if (data.id) {
      await dbExecute(
        `UPDATE collections SET name = ?, slug = ?, kind = ?, description = ?, image_url = ?, sort_order = ?, is_active = ? WHERE id = ?`,
        [
          data.name,
          data.slug,
          data.kind,
          data.description ?? null,
          data.image_url ?? null,
          data.sort_order ?? 0,
          data.is_active === false ? 0 : 1,
          id,
        ],
      );
    } else {
      await dbExecute(
        `INSERT INTO collections (id, name, slug, kind, description, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          data.name,
          data.slug,
          data.kind,
          data.description ?? null,
          data.image_url ?? null,
          data.sort_order ?? 0,
          data.is_active === false ? 0 : 1,
        ],
      );
    }
    return { ok: true };
  });

export const adminDeleteCollection = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    await dbExecute("DELETE FROM collections WHERE id = ?", [data.id]);
    return { ok: true };
  });

/* ------------ rates ------------ */

export const adminGetRates = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const rows = await dbQuery<Record<string, unknown>>("SELECT * FROM rates ORDER BY sort_order ASC");
    return rows.map(mapRate);
  });

export const adminSaveRate = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { key: string; current_rate: number | null; notes?: string | null }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const before = await dbQueryOne<{ current_rate: number | null }>(
      "SELECT current_rate FROM rates WHERE `key` = ? LIMIT 1",
      [data.key],
    );
    const prevNum = before?.current_rate != null ? Number(before.current_rate) : null;
    const nextNum = data.current_rate != null ? Number(data.current_rate) : null;
    const changed = prevNum !== nextNum;

    if (changed) {
      await dbExecute(
        "UPDATE rates SET previous_rate = ?, current_rate = ?, notes = ?, source = 'manual', source_updated_at = UTC_TIMESTAMP(), updated_at = UTC_TIMESTAMP(), updated_by = ? WHERE `key` = ?",
        [prevNum, nextNum, data.notes ?? null, context.userId, data.key],
      );
    } else {
      await dbExecute(
        "UPDATE rates SET notes = ?, updated_at = UTC_TIMESTAMP(), updated_by = ? WHERE `key` = ?",
        [data.notes ?? null, context.userId, data.key],
      );
    }
    await logAuditEvent(context.userId, "rate_update", "rate", data.key, {
      from: prevNum,
      to: nextNum,
    });
    return { ok: true };
  });

/* ------------ offers / reviews / homepage / settings ------------ */

export const adminGetOffers = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const rows = await dbQuery<Record<string, unknown>>("SELECT * FROM offers ORDER BY sort_order ASC");
    return rows.map(mapOffer);
  });

export const adminSaveOffer = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: Partial<Offer> & { title: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const id = data.id ?? crypto.randomUUID();
    if (data.id) {
      await dbExecute(
        `UPDATE offers SET title = ?, description = ?, badge = ?, image_url = ?, link = ?, is_active = ?, starts_at = ?, ends_at = ?, sort_order = ? WHERE id = ?`,
        [
          data.title,
          data.description ?? null,
          data.badge ?? null,
          data.image_url ?? null,
          data.link ?? null,
          data.is_active === false ? 0 : 1,
          toMysqlDatetime(data.starts_at),
          toMysqlDatetime(data.ends_at),
          data.sort_order ?? 0,
          id,
        ],
      );
    } else {
      await dbExecute(
        `INSERT INTO offers (id, title, description, badge, image_url, link, is_active, starts_at, ends_at, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          data.title,
          data.description ?? null,
          data.badge ?? null,
          data.image_url ?? null,
          data.link ?? null,
          data.is_active === false ? 0 : 1,
          toMysqlDatetime(data.starts_at),
          toMysqlDatetime(data.ends_at),
          data.sort_order ?? 0,
        ],
      );
    }
    return { ok: true };
  });

export const adminDeleteOffer = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    await dbExecute("DELETE FROM offers WHERE id = ?", [data.id]);
    return { ok: true };
  });

export const adminGetReviews = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const rows = await dbQuery<Record<string, unknown>>("SELECT * FROM reviews ORDER BY sort_order ASC");
    return rows.map(mapReview);
  });

export const adminSaveReview = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: Partial<Review> & { customer_name: string; review_text: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const id = data.id ?? crypto.randomUUID();
    if (data.id) {
      await dbExecute(
        `UPDATE reviews SET customer_name = ?, rating = ?, review_text = ?, source = ?, review_date = ?, is_visible = ?, is_featured = ?, sort_order = ? WHERE id = ?`,
        [
          data.customer_name,
          data.rating ?? 5,
          data.review_text,
          data.source ?? "Google",
          data.review_date ?? null,
          data.is_visible === false ? 0 : 1,
          data.is_featured ? 1 : 0,
          data.sort_order ?? 0,
          id,
        ],
      );
    } else {
      await dbExecute(
        `INSERT INTO reviews (id, customer_name, rating, review_text, source, review_date, is_visible, is_featured, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          data.customer_name,
          data.rating ?? 5,
          data.review_text,
          data.source ?? "Google",
          data.review_date ?? null,
          data.is_visible === false ? 0 : 1,
          data.is_featured ? 1 : 0,
          data.sort_order ?? 0,
        ],
      );
    }
    return { ok: true };
  });

export const adminDeleteReview = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    await dbExecute("DELETE FROM reviews WHERE id = ?", [data.id]);
    return { ok: true };
  });

export const adminGetHomepage = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const [sections, settings] = await Promise.all([
      dbQuery<Record<string, unknown>>("SELECT * FROM homepage_sections ORDER BY sort_order ASC"),
      dbQuery<Record<string, unknown>>("SELECT * FROM settings"),
    ]);
    return {
      sections: sections.map(mapSection),
      settings: settings.map(mapSetting),
    };
  });

export const adminSaveSection = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    (i: { key: string; title?: string; subtitle?: string | null; is_visible?: boolean; sort_order?: number }) => i,
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const sets: string[] = [];
    const params: unknown[] = [];
    if (data.title !== undefined) {
      sets.push("title = ?");
      params.push(data.title);
    }
    if (data.subtitle !== undefined) {
      sets.push("subtitle = ?");
      params.push(data.subtitle);
    }
    if (data.is_visible !== undefined) {
      sets.push("is_visible = ?");
      params.push(data.is_visible ? 1 : 0);
    }
    if (data.sort_order !== undefined) {
      sets.push("sort_order = ?");
      params.push(data.sort_order);
    }
    if (sets.length > 0) {
      params.push(data.key);
      await dbExecute(`UPDATE homepage_sections SET ${sets.join(", ")} WHERE \`key\` = ?`, params);
    }
    return { ok: true };
  });

export const adminSaveSetting = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { key: string; value: Record<string, unknown> }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    await dbExecute(
      `INSERT INTO settings (\`key\`, value, is_public)
       VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE value = VALUES(value)`,
      [data.key, JSON.stringify(data.value)],
    );
    await logAuditEvent(context.userId, "settings_update", "setting", data.key);
    return { ok: true };
  });

/* ------------ customer checkout / enquiries ------------ */

export const createCustomerOrder = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    (i: {
      customer_name: string;
      customer_email?: string | null;
      customer_phone: string;
      shipping_address: string;
      shipping_city: string;
      shipping_state: string;
      shipping_pincode: string;
      subtotal: number;
      shipping_charge?: number;
      discount?: number;
      total_amount: number;
      payment_method?: string;
      coupon_code?: string | null;
      coupon_discount?: number;
      items: {
        product_id: string;
        product_name: string;
        product_slug?: string | null;
        quantity: number;
        unit_price: number;
        total_price: number;
        product_image?: string | null;
        ring_size?: string | null;
      }[];
    }) => {
      if (!i.customer_name?.trim()) throw new Error("Customer name is required");
      if (!i.customer_phone?.trim()) throw new Error("Customer phone is required");
      if (!i.shipping_address?.trim()) throw new Error("Shipping address is required");
      if (!i.shipping_city?.trim()) throw new Error("Shipping city is required");
      if (!i.shipping_state?.trim()) throw new Error("Shipping state is required");
      if (!i.shipping_pincode?.trim()) throw new Error("Shipping pincode is required");
      if (!Array.isArray(i.items) || i.items.length === 0) throw new Error("Your cart is empty");
      if (!Number.isFinite(Number(i.total_amount)) || Number(i.total_amount) <= 0) {
        throw new Error("Invalid order amount");
      }

      return {
        ...i,
        customer_name: i.customer_name.trim(),
        customer_email: i.customer_email?.trim() || null,
        customer_phone: i.customer_phone.trim(),
        shipping_address: i.shipping_address.trim(),
        shipping_city: i.shipping_city.trim(),
        shipping_state: i.shipping_state.trim(),
        shipping_pincode: i.shipping_pincode.trim(),
        subtotal: Number(i.subtotal) || 0,
        shipping_charge: Number(i.shipping_charge) || 0,
        discount: Number(i.discount) || 0,
        total_amount: Number(i.total_amount),
        coupon_discount: Number(i.coupon_discount) || 0,
        payment_method: i.payment_method || "razorpay",
      };
    },
  )
  .handler(async ({ context, data }) => {
    const orderId = crypto.randomUUID();
    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    await dbExecute(
      `INSERT INTO orders (
        id, order_number, customer_name, customer_email, customer_phone,
        shipping_address, shipping_city, shipping_state, shipping_pincode,
        subtotal, shipping_charge, discount, total_amount,
        payment_method, payment_status, order_status,
        coupon_code, coupon_discount, user_id, customer_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', ?, ?, ?, ?)`,
      [
        orderId,
        orderNumber,
        data.customer_name,
        data.customer_email,
        data.customer_phone,
        data.shipping_address,
        data.shipping_city,
        data.shipping_state,
        data.shipping_pincode,
        data.subtotal,
        data.shipping_charge,
        data.discount,
        data.total_amount,
        data.payment_method,
        data.coupon_code ?? null,
        data.coupon_discount,
        context.userId,
        context.userId,
      ],
    );

    try {
      for (const item of data.items) {
        await dbExecute(
          `INSERT INTO order_items (
            id, order_id, product_id, product_name, product_slug,
            quantity, unit_price, total_price, product_image, ring_size
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(),
            orderId,
            item.product_id,
            item.product_name,
            item.product_slug ?? null,
            Math.max(1, Number(item.quantity) || 1),
            Number(item.unit_price) || 0,
            Number(item.total_price) || 0,
            item.product_image ?? null,
            item.ring_size ?? null,
          ],
        );
      }
    } catch (err) {
      await dbExecute("DELETE FROM orders WHERE id = ?", [orderId]);
      throw err;
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw new Error("Razorpay server credentials are missing");
    }

    const razorpayAmount = Math.round(Number(data.total_amount) * 100);
    if (!Number.isFinite(razorpayAmount) || razorpayAmount <= 0) {
      throw new Error("Invalid Razorpay amount");
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: razorpayAmount,
        currency: "INR",
        receipt: orderNumber,
        notes: {
          order_id: orderId,
          customer_id: context.userId,
        },
      }),
    });

    const razorpayText = await razorpayResponse.text();
    let razorpayData: {
      id?: string;
      currency?: string;
      error?: { description?: string };
    };
    try {
      razorpayData = JSON.parse(razorpayText);
    } catch {
      throw new Error(`Invalid Razorpay response: ${razorpayText}`);
    }

    if (!razorpayResponse.ok || !razorpayData.id) {
      throw new Error(razorpayData.error?.description ?? "Unable to create Razorpay order");
    }

    await dbExecute("UPDATE orders SET razorpay_order_id = ? WHERE id = ?", [
      razorpayData.id,
      orderId,
    ]);

    return {
      success: true,
      orderId,
      orderNumber,
      razorpayOrderId: razorpayData.id,
      razorpayKeyId: keyId,
      amount: razorpayAmount,
      currency: razorpayData.currency ?? "INR",
    };
  });

export const createCustomerEnquiry = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    (i: {
      customer_name: string;
      customer_email?: string | null;
      customer_phone: string;
      customer_address?: string | null;
      customer_city?: string | null;
      customer_state?: string | null;
      customer_pincode?: string | null;
      message?: string | null;
      items?: {
        product_id: string;
        product_name: string;
        product_slug?: string | null;
        quantity: number;
        unit_price?: number;
        total_price?: number;
        product_image?: string | null;
        ring_size?: string | null;
      }[];
    }) => {
      if (!i.customer_name?.trim()) throw new Error("Customer name is required");
      if (!i.customer_phone?.trim()) throw new Error("Customer phone is required");
      return {
        ...i,
        customer_name: i.customer_name.trim(),
        customer_phone: i.customer_phone.trim(),
        customer_email: i.customer_email?.trim() || null,
      };
    },
  )
  .handler(async ({ context, data }) => {
    const firstItem = data.items?.[0];
    const enquiryId = crypto.randomUUID();
    const enquiryMessage = {
      message: data.message?.trim() || null,
      email: data.customer_email,
      address: data.customer_address?.trim() || null,
      city: data.customer_city?.trim() || null,
      state: data.customer_state?.trim() || null,
      pincode: data.customer_pincode?.trim() || null,
      items: data.items ?? [],
      userId: context.userId,
    };

    await dbExecute(
      `INSERT INTO enquiries (
        id, product_id, product_name, customer_name, customer_email,
        customer_address, customer_city, customer_state, customer_pincode,
        phone, message, channel, status, cart_items
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'website', 'new', ?)`,
      [
        enquiryId,
        firstItem?.product_id ?? null,
        firstItem?.product_name ?? "Website enquiry",
        data.customer_name,
        data.customer_email,
        data.customer_address?.trim() || null,
        data.customer_city?.trim() || null,
        data.customer_state?.trim() || null,
        data.customer_pincode?.trim() || null,
        data.customer_phone,
        JSON.stringify(enquiryMessage),
        JSON.stringify(data.items ?? []),
      ],
    );

    void sendEnquiryNotificationEmail({
      customer_name: data.customer_name,
      phone: data.customer_phone,
      email: data.customer_email,
      product_name: firstItem?.product_name ?? "Checkout Enquiry",
      message: data.message?.trim() || `Enquiry for ${data.items?.length ?? 0} item(s)`,
    });

    return { success: true, enquiryId };
  });

export const adminUpdateEnquiry = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { id: string; status: string }) => i)
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    await dbExecute("UPDATE enquiries SET status = ? WHERE id = ?", [data.status, data.id]);
    return { ok: true };
  });

/* ------------ orders ------------ */

export const getAdminOrders = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const orders = await dbQuery<Record<string, unknown>>(
      "SELECT * FROM orders ORDER BY created_at DESC",
    );
    if (orders.length === 0) return { orders: [] };

    const orderIds = orders.map((o) => String(o.id));
    const items = await dbQuery<Record<string, unknown>>(
      `SELECT * FROM order_items WHERE order_id IN (${placeholders(orderIds.length)})`,
      orderIds,
    );

    const itemsByOrder = new Map<string, {
      id: string;
      order_id: string;
      product_id: string | null;
      product_name: string;
      product_slug: string | null;
      quantity: number;
      unit_price: number;
      total_price: number;
      product_image: string | null;
      ring_size: string | null;
      created_at: string;
    }[]>();
    for (const item of items) {
      const oid = String(item.order_id);
      const existing = itemsByOrder.get(oid) ?? [];
      existing.push({
        id: String(item.id),
        order_id: oid,
        product_id: (item.product_id as string | null) ?? null,
        product_name: String(item.product_name),
        product_slug: (item.product_slug as string | null) ?? null,
        quantity: toNum(item.quantity, 1),
        unit_price: toNum(item.unit_price, 0),
        total_price: toNum(item.total_price, 0),
        product_image: (item.product_image as string | null) ?? null,
        ring_size: (item.ring_size as string | null) ?? null,
        created_at: toIsoString(item.created_at),
      });
      itemsByOrder.set(oid, existing);
    }

    return {
      orders: orders.map((order) => ({
        id: String(order.id),
        order_number: String(order.order_number),
        customer_id: (order.customer_id as string | null) ?? null,
        user_id: (order.user_id as string | null) ?? null,
        customer_name: String(order.customer_name),
        customer_email: (order.customer_email as string | null) ?? null,
        customer_phone: String(order.customer_phone),
        shipping_address: (order.shipping_address as string | null) ?? null,
        shipping_city: (order.shipping_city as string | null) ?? null,
        shipping_state: (order.shipping_state as string | null) ?? null,
        shipping_pincode: (order.shipping_pincode as string | null) ?? null,
        subtotal: toNum(order.subtotal, 0),
        shipping_charge: toNum(order.shipping_charge, 0),
        discount: toNum(order.discount, 0),
        coupon_code: (order.coupon_code as string | null) ?? null,
        coupon_discount: toNum(order.coupon_discount, 0),
        total_amount: toNum(order.total_amount, 0),
        payment_method: String(order.payment_method ?? "razorpay"),
        payment_status: String(order.payment_status ?? "pending"),
        order_status: String(order.order_status ?? "pending"),
        razorpay_order_id: (order.razorpay_order_id as string | null) ?? null,
        razorpay_payment_id: (order.razorpay_payment_id as string | null) ?? null,
        razorpay_signature: (order.razorpay_signature as string | null) ?? null,
        created_at: toIsoString(order.created_at),
        updated_at: toIsoString(order.updated_at),
        items: itemsByOrder.get(String(order.id)) ?? [],
      })),
    };
  });

/* ------------ admin enquiries ------------ */

export const adminGetEnquiries = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const rows = await dbQuery<Record<string, unknown>>(
      "SELECT * FROM enquiries ORDER BY created_at DESC",
    );
    return rows.map(mapEnquiry);
  });

/* ------------ customers ------------ */

export const getAdminCustomers = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);

    const [customerList, orderList] = await Promise.all([
      dbQuery<Record<string, unknown>>(
        "SELECT id, full_name, phone, email, created_at, updated_at FROM customer_profiles ORDER BY created_at DESC",
      ),
      dbQuery<Record<string, unknown>>("SELECT * FROM orders ORDER BY created_at DESC"),
    ]);

    const orderIds = orderList.map((o) => String(o.id));
    let orderItems: Record<string, unknown>[] = [];
    if (orderIds.length > 0) {
      orderItems = await dbQuery<Record<string, unknown>>(
        `SELECT * FROM order_items WHERE order_id IN (${placeholders(orderIds.length)})`,
        orderIds,
      );
    }

    const itemsByOrder = new Map<string, {
      id: string;
      order_id: string;
      product_id: string | null;
      product_name: string;
      product_slug: string | null;
      quantity: number;
      unit_price: number;
      total_price: number;
      product_image: string | null;
      ring_size: string | null;
      created_at: string;
    }[]>();
    for (const item of orderItems) {
      const oid = String(item.order_id);
      const existing = itemsByOrder.get(oid) ?? [];
      existing.push({
        id: String(item.id),
        order_id: oid,
        product_id: (item.product_id as string | null) ?? null,
        product_name: String(item.product_name),
        product_slug: (item.product_slug as string | null) ?? null,
        quantity: toNum(item.quantity, 1),
        unit_price: toNum(item.unit_price, 0),
        total_price: toNum(item.total_price, 0),
        product_image: (item.product_image as string | null) ?? null,
        ring_size: (item.ring_size as string | null) ?? null,
        created_at: toIsoString(item.created_at),
      });
      itemsByOrder.set(oid, existing);
    }

    const ordersByCustomer = new Map<string, {
      id: string;
      order_number: string;
      customer_id: string | null;
      user_id: string | null;
      customer_name: string;
      customer_email: string | null;
      customer_phone: string;
      shipping_address: string | null;
      shipping_city: string | null;
      shipping_state: string | null;
      shipping_pincode: string | null;
      subtotal: number;
      shipping_charge: number;
      discount: number;
      coupon_code: string | null;
      coupon_discount: number;
      total_amount: number;
      payment_method: string;
      payment_status: string;
      order_status: string;
      razorpay_order_id: string | null;
      razorpay_payment_id: string | null;
      razorpay_signature: string | null;
      created_at: string;
      updated_at: string;
      items: {
        id: string;
        order_id: string;
        product_id: string | null;
        product_name: string;
        product_slug: string | null;
        quantity: number;
        unit_price: number;
        total_price: number;
        product_image: string | null;
        ring_size: string | null;
        created_at: string;
      }[];
    }[]>();
    for (const order of orderList) {
      const customerId = String(order.customer_id ?? order.user_id ?? "");
      if (!customerId) continue;
      const existing = ordersByCustomer.get(customerId) ?? [];
      existing.push({
        id: String(order.id),
        order_number: String(order.order_number),
        customer_id: (order.customer_id as string | null) ?? null,
        user_id: (order.user_id as string | null) ?? null,
        customer_name: String(order.customer_name),
        customer_email: (order.customer_email as string | null) ?? null,
        customer_phone: String(order.customer_phone),
        shipping_address: (order.shipping_address as string | null) ?? null,
        shipping_city: (order.shipping_city as string | null) ?? null,
        shipping_state: (order.shipping_state as string | null) ?? null,
        shipping_pincode: (order.shipping_pincode as string | null) ?? null,
        subtotal: toNum(order.subtotal, 0),
        shipping_charge: toNum(order.shipping_charge, 0),
        discount: toNum(order.discount, 0),
        coupon_code: (order.coupon_code as string | null) ?? null,
        coupon_discount: toNum(order.coupon_discount, 0),
        total_amount: toNum(order.total_amount, 0),
        payment_method: String(order.payment_method ?? "razorpay"),
        payment_status: String(order.payment_status ?? "pending"),
        order_status: String(order.order_status ?? "pending"),
        razorpay_order_id: (order.razorpay_order_id as string | null) ?? null,
        razorpay_payment_id: (order.razorpay_payment_id as string | null) ?? null,
        razorpay_signature: (order.razorpay_signature as string | null) ?? null,
        created_at: toIsoString(order.created_at),
        updated_at: toIsoString(order.updated_at),
        items: itemsByOrder.get(String(order.id)) ?? [],
      });
      ordersByCustomer.set(customerId, existing);
    }

    return customerList.map((customer) => {
      const cid = String(customer.id);
      const customerOrders = ordersByCustomer.get(cid) ?? [];
      const paidOrders = customerOrders.filter((order) => {
        const paymentStatus = String(order.payment_status ?? "").trim().toLowerCase();
        return (
          paymentStatus === "paid" ||
          paymentStatus === "captured" ||
          paymentStatus === "completed" ||
          paymentStatus === "success" ||
          paymentStatus === "successful"
        );
      });

      const totalSpent = paidOrders.reduce((sum, order) => {
        const amount = Number(order.total_amount ?? 0);
        return sum + (Number.isFinite(amount) ? amount : 0);
      }, 0);

      return {
        id: cid,
        full_name: (customer.full_name as string | null) ?? null,
        phone: (customer.phone as string | null) ?? null,
        email: (customer.email as string | null) ?? null,
        created_at: toIsoString(customer.created_at),
        updated_at: toIsoString(customer.updated_at),
        orders: customerOrders,
        total_orders: customerOrders.length,
        paid_orders: paidOrders.length,
        total_spent: totalSpent,
      };
    });
  });

/* ------------ query options ------------ */
export const adminDashboardQuery = queryOptions({ queryKey: ["admin", "dashboard"], queryFn: () => getAdminDashboard() });
export const adminLookupsQuery = queryOptions({ queryKey: ["admin", "lookups"], queryFn: () => adminGetLookups() });
export const adminRatesQuery = queryOptions({ queryKey: ["admin", "rates"], queryFn: () => adminGetRates() });
export const adminOffersQuery = queryOptions({ queryKey: ["admin", "offers"], queryFn: () => adminGetOffers() });
export const adminReviewsQuery = queryOptions({ queryKey: ["admin", "reviews"], queryFn: () => adminGetReviews() });
export const adminHomepageQuery = queryOptions({ queryKey: ["admin", "homepage"], queryFn: () => adminGetHomepage() });
export const adminEnquiriesQuery = queryOptions({ queryKey: ["admin", "enquiries"], queryFn: () => adminGetEnquiries() });
export const adminMediaQuery = queryOptions({ queryKey: ["admin", "media"], queryFn: () => adminListMedia({ data: {} }) });
export const adminAdminsQuery = queryOptions({ queryKey: ["admin", "admins"], queryFn: () => adminGetAdmins() });

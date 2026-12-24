import {
  computeDiscountPct,
  dbQuery,
  dbQueryOne,
  parseJson,
  parseStringArray,
  placeholders,
  toBool,
  toIsoString,
  toNullableIso,
  toNullableNum,
  toNum,
} from "./db.server";
import type { CatalogSearch } from "./filters";
import type {
  Category,
  CategoryLite,
  Collection,
  Json,
  ProductCard,
  ProductFull,
  ProductImage,
  SettingsMap,
} from "./types";

type RateMap = Record<string, number>;

function getRate(rates: RateMap, key: string): number {
  const value = rates[key];
  return value !== undefined && Number.isFinite(value) ? value : 0;
}

function getMetalRate(rates: RateMap, metal: string | null, purity: string | null): number {
  const m = (metal ?? "").toLowerCase();
  const p = (purity ?? "").toLowerCase();

  if (m.includes("silver")) return getRate(rates, "silver");
  if (p.includes("24")) return getRate(rates, "gold_24k");
  if (p.includes("22")) return getRate(rates, "gold_22k");
  if (p.includes("18")) return getRate(rates, "gold_18k");
  if (p.includes("14")) return getRate(rates, "gold_18k");
  return 0;
}

export function calculateProductPrice(
  product: {
    price: number;
    pricing_mode?: string | null;
    metal?: string | null;
    purity?: string | null;
    product_weight?: number | null;
    diamond_carat?: number | null;
    making_charges?: number | null;
    stone_charges?: number | null;
  },
  rates: RateMap,
): number {
  if (product.pricing_mode !== "automatic") {
    return Number(product.price) || 0;
  }

  const productWeight = Number(product.product_weight) || 0;
  const diamondCarat = Number(product.diamond_carat) || 0;
  const metalRate = getMetalRate(rates, product.metal ?? null, product.purity ?? null);

  if (productWeight <= 0 || metalRate <= 0) {
    return Number(product.price) || 0;
  }

  const metalValue = metalRate * productWeight;
  const diamondValue = getRate(rates, "diamond_per_carat") * diamondCarat;
  const makingCharges = Number(product.making_charges) || 0;
  const stoneCharges = Number(product.stone_charges) || 0;

  return Math.round(metalValue + diamondValue + makingCharges + stoneCharges);
}

export async function fetchCurrentRates(): Promise<RateMap> {
  try {
    const rows = await dbQuery<{ key: string; current_rate: number | null }>(
      "SELECT `key`, current_rate FROM rates",
    );
    const rates: RateMap = {};
    for (const row of rows) {
      rates[row.key] = Number(row.current_rate) || 0;
    }
    return rates;
  } catch (err) {
    console.error("[catalog] rates query failed:", err);
    return {};
  }
}

export function mapCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    group: String(row.group ?? "type"),
    parent_id: (row.parent_id as string | null) ?? null,
    description: (row.description as string | null) ?? null,
    image_url: (row.image_url as string | null) ?? null,
    sort_order: toNum(row.sort_order, 0),
    is_active: toBool(row.is_active),
    show_in_catalog: toBool(row.show_in_catalog),
    catalog_image_url: (row.catalog_image_url as string | null) ?? null,
    catalog_layout: String(row.catalog_layout ?? "standard"),
    catalog_sort_order: toNum(row.catalog_sort_order, 0),
    created_at: toIsoString(row.created_at),
    updated_at: toIsoString(row.updated_at),
  };
}

export function mapCollection(row: Record<string, unknown>): Collection {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    kind: String(row.kind ?? "collection"),
    description: (row.description as string | null) ?? null,
    image_url: (row.image_url as string | null) ?? null,
    sort_order: toNum(row.sort_order, 0),
    is_active: toBool(row.is_active),
    created_at: toIsoString(row.created_at),
    updated_at: toIsoString(row.updated_at),
  };
}

export function mapProductImage(row: Record<string, unknown>): ProductImage {
  return {
    id: String(row.id),
    product_id: String(row.product_id),
    url: String(row.url),
    storage_path: (row.storage_path as string | null) ?? null,
    alt: (row.alt as string | null) ?? null,
    sort_order: toNum(row.sort_order, 0),
    created_at: toIsoString(row.created_at),
  };
}

export function sortImages<T extends { images: { sort_order: number }[] }>(product: T): T {
  product.images = [...(product.images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  return product;
}

export async function hydrateProductCards(
  rows: Record<string, unknown>[],
  rates: RateMap,
  categoryMap?: Map<string, CategoryLite>,
): Promise<ProductCard[]> {
  if (rows.length === 0) return [];

  const productIds = rows.map((r) => String(r.id));
  const imageRows = await dbQuery<Record<string, unknown>>(
    `SELECT id, product_id, url, alt, sort_order
     FROM product_images
     WHERE product_id IN (${placeholders(productIds.length)})
     ORDER BY sort_order ASC`,
    productIds,
  );

  const imagesByProduct = new Map<string, ProductCard["images"]>();
  for (const img of imageRows) {
    const pid = String(img.product_id);
    const list = imagesByProduct.get(pid) ?? [];
    list.push({
      id: String(img.id),
      url: String(img.url),
      alt: (img.alt as string | null) ?? null,
      sort_order: toNum(img.sort_order, 0),
    });
    imagesByProduct.set(pid, list);
  }

  let cats = categoryMap;
  if (!cats) {
    const catIds = Array.from(
      new Set(
        rows
          .flatMap((r) => [r.category_id, r.subcategory_id])
          .filter((v): v is string => typeof v === "string" && v.length > 0),
      ),
    );
    cats = new Map<string, CategoryLite>();
    if (catIds.length > 0) {
      const catRows = await dbQuery<Record<string, unknown>>(
        `SELECT id, name, slug FROM categories WHERE id IN (${placeholders(catIds.length)})`,
        catIds,
      );
      for (const c of catRows) {
        cats.set(String(c.id), {
          id: String(c.id),
          name: String(c.name),
          slug: String(c.slug),
        });
      }
    }
  }

  return rows.map((row) => {
    const basePrice = toNum(row.price, 0);
    const originalPrice = toNullableNum(row.original_price);
    const price = calculateProductPrice(
      {
        price: basePrice,
        pricing_mode: (row.pricing_mode as string | null) ?? "fixed",
        metal: (row.metal as string | null) ?? null,
        purity: (row.purity as string | null) ?? null,
        product_weight: toNullableNum(row.product_weight),
        diamond_carat: toNullableNum(row.diamond_carat),
        making_charges: toNullableNum(row.making_charges),
        stone_charges: toNullableNum(row.stone_charges),
      },
      rates,
    );
    const discountPct =
      row.pricing_mode === "automatic"
        ? computeDiscountPct(price, originalPrice)
        : toNum(row.discount_pct, computeDiscountPct(price, originalPrice));

    const categoryId = (row.category_id as string | null) ?? null;
    const subcategoryId = (row.subcategory_id as string | null) ?? null;

    return {
      id: String(row.id),
      name: String(row.name),
      slug: String(row.slug),
      sku: (row.sku as string | null) ?? null,
      price,
      original_price: originalPrice,
      offer_label: (row.offer_label as string | null) ?? null,
      metal: (row.metal as string | null) ?? null,
      purity: (row.purity as string | null) ?? null,
      stone: (row.stone as string | null) ?? null,
      diamond_type: (row.diamond_type as string | null) ?? null,
      is_new: toBool(row.is_new),
      best_seller: toBool(row.best_seller),
      featured: toBool(row.featured),
      stock_status: String(row.stock_status ?? "in_stock"),
      status: String(row.status ?? "published"),
      discount_pct: discountPct,
      diamond_carat: toNullableNum(row.diamond_carat),
      diamond_shape: (row.diamond_shape as string | null) ?? null,
      images: imagesByProduct.get(String(row.id)) ?? [],
      category: categoryId ? cats!.get(categoryId) ?? null : null,
      subcategory: subcategoryId ? cats!.get(subcategoryId) ?? null : null,
    };
  });
}

export async function fetchCategories(): Promise<Category[]> {
  try {
    const rows = await dbQuery<Record<string, unknown>>(
      "SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC",
    );
    return rows.map(mapCategory);
  } catch (err) {
    console.error("[catalog] categories query failed:", err);
    return [];
  }
}

export async function fetchCollections(kind?: string): Promise<Collection[]> {
  try {
    const rows = kind
      ? await dbQuery<Record<string, unknown>>(
          "SELECT * FROM collections WHERE is_active = 1 AND kind = ? ORDER BY sort_order ASC",
          [kind],
        )
      : await dbQuery<Record<string, unknown>>(
          "SELECT * FROM collections WHERE is_active = 1 ORDER BY sort_order ASC",
        );
    return rows.map(mapCollection);
  } catch (err) {
    console.error("[catalog] collections query failed:", err);
    return [];
  }
}

export async function fetchSettings(): Promise<SettingsMap> {
  try {
    const rows = await dbQuery<{ key: string; value: unknown }>(
      "SELECT `key`, value FROM settings WHERE is_public = 1",
    );
    const out: SettingsMap = {};
    for (const row of rows) {
      out[row.key] = parseJson<Json>(row.value, {});
    }
    return out;
  } catch (err) {
    console.error("[catalog] settings query failed:", err);
    return {};
  }
}

export const PAGE_SIZE = 24;

export interface CatalogResult {
  items: ProductCard[];
  total: number;
  page: number;
  pageSize: number;
  category: Category | null;
  collection: Collection | null;
}

export async function queryCatalog(s: CatalogSearch): Promise<CatalogResult> {
  const [rates, categories, collections] = await Promise.all([
    fetchCurrentRates(),
    fetchCategories(),
    s.collection ? fetchCollections() : Promise.resolve([] as Collection[]),
  ]);

  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const catById = new Map<string, CategoryLite>(
    categories.map((c) => [c.id, { id: c.id, name: c.name, slug: c.slug }]),
  );

  const category = s.cat ? bySlug.get(s.cat) ?? null : null;
  const type = s.type ? bySlug.get(s.type) ?? null : null;
  const collection = s.collection
    ? collections.find((item) => item.slug === s.collection) ?? null
    : null;
  const giftsAny = s.collection === "__gifts";

  const where: string[] = ["p.status = 'published'", "p.deleted_at IS NULL"];
  const params: unknown[] = [];
  let joinSql = "";

  if (collection) {
    joinSql += " INNER JOIN product_collections pc ON pc.product_id = p.id";
    where.push("pc.collection_id = ?");
    params.push(collection.id);
  } else if (giftsAny) {
    joinSql +=
      " INNER JOIN product_collections pc ON pc.product_id = p.id INNER JOIN collections col ON col.id = pc.collection_id";
    where.push("col.kind = 'gift'");
  }

  if (category) {
    if (category.slug === "diamond-jewellery") {
      where.push("(p.category_id = ? OR p.subcategory_id = ? OR p.diamond_type IS NOT NULL)");
      params.push(category.id, category.id);
    } else if (category.slug === "solitaire-jewellery") {
      where.push(
        "(p.category_id = ? OR p.stone = 'Solitaire' OR p.diamond_type = 'Solitaire' OR p.num_stones = 'Solitaire')",
      );
      params.push(category.id);
    } else if (category.slug === "gemstone-jewellery") {
      where.push(
        "(p.category_id = ? OR p.stone IN ('Ruby','Emerald','Sapphire','Pearl','Gemstone','Diamond + Gemstone'))",
      );
      params.push(category.id);
    } else {
      where.push("(p.category_id = ? OR p.subcategory_id = ?)");
      params.push(category.id, category.id);
    }
  }

  if (type) {
    where.push("(p.category_id = ? OR p.subcategory_id = ?)");
    params.push(type.id, type.id);
  }

  if (s.q?.trim()) {
    const words = s.q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
    for (const word of words) {
      const safeWord = word.replace(/[%_]/g, "");
      if (safeWord) {
        where.push("LOWER(COALESCE(p.search_text, p.name)) LIKE ?");
        params.push(`%${safeWord}%`);
      }
    }
  }

  const addIn = (col: string, values?: string[]) => {
    if (values?.length) {
      where.push(`${col} IN (${placeholders(values.length)})`);
      params.push(...values);
    }
  };

  addIn("p.metal", s.metal);
  addIn("p.purity", s.purity);
  addIn("p.gender", s.gender);
  addIn("p.stone", s.stone);
  addIn("p.diamond_type", s.dtype);
  addIn("p.diamond_shape", s.shape);
  addIn("p.diamond_colour", s.colour);
  addIn("p.diamond_clarity", s.clarity);
  addIn("p.num_stones", s.stones);
  addIn("p.style", s.style);
  addIn("p.stock_status", s.avail);

  if (s.occasion?.length) {
    const occClauses = s.occasion.map(() => "JSON_CONTAINS(COALESCE(p.occasions, JSON_ARRAY()), JSON_QUOTE(?))");
    where.push(`(${occClauses.join(" OR ")})`);
    params.push(...s.occasion);
  }

  let rows: Record<string, unknown>[] = [];
  try {
    rows = await dbQuery<Record<string, unknown>>(
      `SELECT DISTINCT p.*
       FROM products p
       ${joinSql}
       WHERE ${where.join(" AND ")}`,
      params,
    );
  } catch (err) {
    console.error("[catalog] query failed:", err);
    return {
      items: [],
      total: 0,
      page: s.page ?? 1,
      pageSize: PAGE_SIZE,
      category: category ?? type,
      collection,
    };
  }

  // Compute live prices and filter/sort in memory (consistent with automatic pricing mode)
  let enriched = rows.map((row) => {
    const basePrice = toNum(row.price, 0);
    const livePrice = calculateProductPrice(
      {
        price: basePrice,
        pricing_mode: (row.pricing_mode as string | null) ?? "fixed",
        metal: (row.metal as string | null) ?? null,
        purity: (row.purity as string | null) ?? null,
        product_weight: toNullableNum(row.product_weight),
        diamond_carat: toNullableNum(row.diamond_carat),
        making_charges: toNullableNum(row.making_charges),
        stone_charges: toNullableNum(row.stone_charges),
      },
      rates,
    );
    return { row, livePrice };
  });

  if (s.min !== undefined) {
    enriched = enriched.filter((e) => e.livePrice >= s.min!);
  }
  if (s.max !== undefined) {
    enriched = enriched.filter((e) => e.livePrice <= s.max!);
  }

  switch (s.sort ?? "recommended") {
    case "price_asc":
      enriched.sort((a, b) => a.livePrice - b.livePrice);
      break;
    case "price_desc":
      enriched.sort((a, b) => b.livePrice - a.livePrice);
      break;
    case "newest":
      enriched.sort(
        (a, b) =>
          new Date(String(b.row.created_at ?? "")).getTime() -
          new Date(String(a.row.created_at ?? "")).getTime(),
      );
      break;
    case "popular":
      enriched.sort((a, b) => toNum(b.row.popularity, 0) - toNum(a.row.popularity, 0));
      break;
    case "best_selling":
      enriched.sort((a, b) => toNum(b.row.sales_count, 0) - toNum(a.row.sales_count, 0));
      break;
    case "discount":
      enriched.sort(
        (a, b) => toNum(b.row.original_price, 0) - toNum(a.row.original_price, 0),
      );
      break;
    default:
      enriched.sort((a, b) => {
        const featDiff = Number(toBool(b.row.featured)) - Number(toBool(a.row.featured));
        if (featDiff !== 0) return featDiff;
        return toNum(b.row.popularity, 0) - toNum(a.row.popularity, 0);
      });
      break;
  }

  const page = s.page ?? 1;
  const total = enriched.length;
  const from = (page - 1) * PAGE_SIZE;
  const sliceRows = enriched.slice(from, from + PAGE_SIZE).map((e) => e.row);

  const items = await hydrateProductCards(sliceRows, rates, catById);

  return {
    items,
    total,
    page,
    pageSize: PAGE_SIZE,
    category: category ?? type,
    collection,
  };
}

export function mapProductFullBase(row: Record<string, unknown>): Omit<ProductFull, "images" | "category" | "subcategory" | "collections"> {
  const price = toNum(row.price, 0);
  const originalPrice = toNullableNum(row.original_price);
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    sku: (row.sku as string | null) ?? null,
    category_id: (row.category_id as string | null) ?? null,
    subcategory_id: (row.subcategory_id as string | null) ?? null,
    price,
    original_price: originalPrice,
    discount_pct: toNum(row.discount_pct, computeDiscountPct(price, originalPrice)),
    offer_label: (row.offer_label as string | null) ?? null,
    metal: (row.metal as string | null) ?? null,
    purity: (row.purity as string | null) ?? null,
    gender: (row.gender as string | null) ?? null,
    stone: (row.stone as string | null) ?? null,
    occasions: parseStringArray(row.occasions),
    style: (row.style as string | null) ?? null,
    diamond_type: (row.diamond_type as string | null) ?? null,
    diamond_shape: (row.diamond_shape as string | null) ?? null,
    diamond_carat: toNullableNum(row.diamond_carat),
    diamond_colour: (row.diamond_colour as string | null) ?? null,
    diamond_clarity: (row.diamond_clarity as string | null) ?? null,
    cut: (row.cut as string | null) ?? null,
    certification: (row.certification as string | null) ?? null,
    num_stones: (row.num_stones as string | null) ?? null,
    total_diamond_weight: toNullableNum(row.total_diamond_weight),
    product_weight: toNullableNum(row.product_weight),
    pricing_mode: String(row.pricing_mode ?? "fixed"),
    making_charges: toNum(row.making_charges, 0),
    stone_charges: toNum(row.stone_charges, 0),
    ring_sizes: row.ring_sizes ? parseStringArray(row.ring_sizes) : null,
    description: (row.description as string | null) ?? null,
    tags: parseStringArray(row.tags),
    featured: toBool(row.featured),
    best_seller: toBool(row.best_seller),
    is_new: toBool(row.is_new),
    status: String(row.status ?? "draft"),
    stock_status: String(row.stock_status ?? "in_stock"),
    popularity: toNum(row.popularity, 0),
    sales_count: toNum(row.sales_count, 0),
    rating: toNum(row.rating, 5),
    seo_title: (row.seo_title as string | null) ?? null,
    seo_description: (row.seo_description as string | null) ?? null,
    search_text: (row.search_text as string | null) ?? null,
    deleted_at: toNullableIso(row.deleted_at),
    created_by: (row.created_by as string | null) ?? null,
    updated_by: (row.updated_by as string | null) ?? null,
    created_at: toIsoString(row.created_at),
    updated_at: toIsoString(row.updated_at),
  };
}

export async function fetchProductBySlug(slug: string): Promise<ProductFull | null> {
  const cleanSlug = String(slug ?? "").trim();
  if (!cleanSlug) return null;

  const row = await dbQueryOne<Record<string, unknown>>(
    "SELECT * FROM products WHERE slug = ? AND status = 'published' AND deleted_at IS NULL LIMIT 1",
    [cleanSlug],
  );
  if (!row) return null;

  const productId = String(row.id);
  const [imageRows, collectionRows, rates, catRows] = await Promise.all([
    dbQuery<Record<string, unknown>>(
      "SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC",
      [productId],
    ),
    dbQuery<Record<string, unknown>>(
      `SELECT c.id, c.name, c.slug, c.kind
       FROM product_collections pc
       INNER JOIN collections c ON c.id = pc.collection_id
       WHERE pc.product_id = ?`,
      [productId],
    ),
    fetchCurrentRates(),
    dbQuery<Record<string, unknown>>(
      "SELECT id, name, slug FROM categories WHERE id IN (?, ?)",
      [row.category_id ?? "", row.subcategory_id ?? ""],
    ),
  ]);

  const catMap = new Map<string, CategoryLite>(
    catRows.map((c) => [String(c.id), { id: String(c.id), name: String(c.name), slug: String(c.slug) }]),
  );

  const base = mapProductFullBase(row);
  const calculatedPrice = calculateProductPrice(base, rates);

  return sortImages({
    ...base,
    price: calculatedPrice,
    discount_pct:
      base.pricing_mode === "automatic"
        ? computeDiscountPct(calculatedPrice, base.original_price)
        : base.discount_pct,
    images: imageRows.map(mapProductImage),
    category: base.category_id ? catMap.get(base.category_id) ?? null : null,
    subcategory: base.subcategory_id ? catMap.get(base.subcategory_id) ?? null : null,
    collections: collectionRows.map((c) => ({
      id: String(c.id),
      name: String(c.name),
      slug: String(c.slug),
      kind: String(c.kind),
    })),
  });
}

export async function fetchRelated(product: ProductFull, limit = 4): Promise<ProductCard[]> {
  try {
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 4));
    const rows = product.category_id
      ? await dbQuery<Record<string, unknown>>(
          `SELECT * FROM products
           WHERE status = 'published' AND deleted_at IS NULL AND id <> ?
             AND (category_id = ? OR subcategory_id = ?)
           ORDER BY popularity DESC
           LIMIT ${safeLimit}`,
          [product.id, product.category_id, product.subcategory_id ?? product.category_id],
        )
      : await dbQuery<Record<string, unknown>>(
          `SELECT * FROM products
           WHERE status = 'published' AND deleted_at IS NULL AND id <> ?
           ORDER BY popularity DESC
           LIMIT ${safeLimit}`,
          [product.id],
        );

    const rates = await fetchCurrentRates();
    return hydrateProductCards(rows, rates);
  } catch (err) {
    console.error("[catalog] related products query failed:", err);
    return [];
  }
}

export async function fetchCollectionProducts(slug: string, limit = 8): Promise<ProductCard[]> {
  try {
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 8));
    const rows = await dbQuery<Record<string, unknown>>(
      `SELECT p.*
       FROM products p
       INNER JOIN product_collections pc ON pc.product_id = p.id
       INNER JOIN collections c ON c.id = pc.collection_id
       WHERE p.status = 'published' AND p.deleted_at IS NULL AND c.slug = ?
       ORDER BY p.featured DESC, p.popularity DESC
       LIMIT ${safeLimit}`,
      [slug],
    );
    const rates = await fetchCurrentRates();
    return hydrateProductCards(rows, rates);
  } catch (err) {
    console.error("[catalog] collection products query failed:", err);
    return [];
  }
}

export async function fetchFlagged(
  flag: "featured" | "best_seller" | "is_new",
  limit = 8,
): Promise<ProductCard[]> {
  try {
    const col = flag === "featured" ? "featured" : flag === "best_seller" ? "best_seller" : "is_new";
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 8));
    const rows = await dbQuery<Record<string, unknown>>(
      `SELECT * FROM products
       WHERE status = 'published' AND deleted_at IS NULL AND \`${col}\` = 1
       ORDER BY popularity DESC
       LIMIT ${safeLimit}`,
    );
    const rates = await fetchCurrentRates();
    return hydrateProductCards(rows, rates);
  } catch (err) {
    console.error(`[catalog] flagged products query failed (${flag}):`, err);
    return [];
  }
}

export async function fetchDiamondProducts(limit = 8): Promise<ProductCard[]> {
  try {
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 8));
    const rows = await dbQuery<Record<string, unknown>>(
      `SELECT * FROM products
       WHERE status = 'published' AND deleted_at IS NULL
         AND diamond_type IS NOT NULL AND best_seller = 1
       ORDER BY sales_count DESC
       LIMIT ${safeLimit}`,
    );
    const rates = await fetchCurrentRates();
    return hydrateProductCards(rows, rates);
  } catch (err) {
    console.error("[catalog] diamond products query failed:", err);
    return [];
  }
}

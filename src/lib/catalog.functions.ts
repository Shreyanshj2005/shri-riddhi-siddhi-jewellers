import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { catalogSearchSchema, type CatalogSearch } from "./filters";
import {
  fetchCategories,
  fetchCollectionProducts,
  fetchCollections,
  fetchCurrentRates,
  fetchDiamondProducts,
  fetchFlagged,
  fetchProductBySlug,
  fetchRelated,
  fetchSettings,
  hydrateProductCards,
  queryCatalog,
} from "./catalog.server";
import { dbExecute, dbQuery, parseJson, placeholders, toBool, toIsoString, toNullableDateString, toNullableIso, toNullableNum, toNum } from "./db.server";
import { sendEnquiryNotificationEmail } from "./mailer.server";
import type { HomepageSection, Json, Offer, ProductCard, Rate, Review } from "./types";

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

export const getCatalog = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => catalogSearchSchema.parse(input ?? {}))
  .handler(async ({ data }) => queryCatalog(data));

export const getProduct = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => input)
  .handler(async ({ data }) => {
    const product = await fetchProductBySlug(data.slug);

    if (!product) {
      return {
        product: null,
        related: [] as ProductCard[],
      };
    }

    const related = await fetchRelated(product);
    return { product, related };
  });

export const getSiteChrome = createServerFn({ method: "GET" }).handler(async () => {
  const [settings, categories, collections] = await Promise.all([
    fetchSettings(),
    fetchCategories(),
    fetchCollections(),
  ]);

  return {
    settings,
    categories,
    collections,
  };
});

export const getHomeData = createServerFn({ method: "GET" }).handler(async () => {
  const rateMap = await fetchCurrentRates();

  const [
    sectionRows,
    rateRows,
    reviewRows,
    offerRows,
    diamondFav,
    solitaire,
    bestDiamonds,
    gold,
    gemRows,
    gifts,
    newArrivals,
    categories,
    collections,
  ] = await Promise.all([
    dbQuery<Record<string, unknown>>("SELECT * FROM homepage_sections ORDER BY sort_order ASC").catch(() => []),
    dbQuery<Record<string, unknown>>("SELECT * FROM rates ORDER BY sort_order ASC").catch(() => []),
    dbQuery<Record<string, unknown>>(
      "SELECT * FROM reviews WHERE is_visible = 1 ORDER BY is_featured DESC, sort_order ASC LIMIT 6",
    ).catch(() => []),
    dbQuery<Record<string, unknown>>(
      "SELECT * FROM offers WHERE is_active = 1 ORDER BY sort_order ASC",
    ).catch(() => []),
    fetchCollectionProducts("diamond-favourites", 8),
    fetchCollectionProducts("solitaire-collection", 4),
    fetchDiamondProducts(8),
    fetchCollectionProducts("best-sellers", 8).then(async (items) => {
      const goldOnly = items.filter((i) => i.metal === "Gold" && !i.diamond_type);
      if (goldOnly.length >= 4) return goldOnly.slice(0, 4);

      const rows = await dbQuery<Record<string, unknown>>(
        `SELECT * FROM products
         WHERE status = 'published' AND deleted_at IS NULL
           AND diamond_type IS NULL AND metal = 'Gold'
         ORDER BY popularity DESC
         LIMIT 4`,
      ).catch(() => []);
      return hydrateProductCards(rows, rateMap);
    }),
    dbQuery<Record<string, unknown>>(
      `SELECT * FROM products
       WHERE status = 'published' AND deleted_at IS NULL
         AND stone IN ('Ruby', 'Emerald', 'Sapphire', 'Pearl', 'Gemstone', 'Diamond + Gemstone')
       ORDER BY popularity DESC
       LIMIT 4`,
    ).catch(() => []),
    fetchCollectionProducts("gift-collection", 4),
    fetchFlagged("is_new", 8),
    fetchCategories(),
    fetchCollections(),
  ]);

  const gems = await hydrateProductCards(gemRows, rateMap);

  return {
    sections: sectionRows.map(mapSection),
    rates: rateRows.map(mapRate),
    reviews: reviewRows.map(mapReview),
    offers: offerRows.map(mapOffer),
    diamondFav,
    solitaire,
    bestDiamonds,
    gold,
    gems,
    gifts,
    newArrivals,
    categories,
    collections,
  };
});

export const getRates = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const rows = await dbQuery<Record<string, unknown>>("SELECT * FROM rates ORDER BY sort_order ASC");
    return rows.map(mapRate);
  } catch (err) {
    console.error("Rates query failed:", err);
    return [];
  }
});

export const getReviews = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const rows = await dbQuery<Record<string, unknown>>(
      "SELECT * FROM reviews WHERE is_visible = 1 ORDER BY is_featured DESC, sort_order ASC",
    );
    return rows.map(mapReview);
  } catch (err) {
    console.error("Reviews query failed:", err);
    return [];
  }
});

export const getWishlistProducts = createServerFn({ method: "POST" })
  .inputValidator((input: { ids: string[] }) => ({
    ids: (input.ids ?? []).slice(0, 100),
  }))
  .handler(async ({ data }) => {
    if (!data.ids.length) return [] as ProductCard[];

    try {
      const [rows, rates] = await Promise.all([
        dbQuery<Record<string, unknown>>(
          `SELECT * FROM products
           WHERE id IN (${placeholders(data.ids.length)})
             AND status = 'published' AND deleted_at IS NULL`,
          data.ids,
        ),
        fetchCurrentRates(),
      ]);
      return hydrateProductCards(rows, rates);
    } catch (err) {
      console.error("Wishlist products query failed:", err);
      return [] as ProductCard[];
    }
  });

export const searchQuick = createServerFn({ method: "GET" })
  .inputValidator((input: { q: string }) => ({
    q: (input.q ?? "").slice(0, 80),
  }))
  .handler(async ({ data }) => {
    if (data.q.trim().length < 2) return [] as ProductCard[];
    const r = await queryCatalog({ q: data.q, page: 1 });
    return r.items.slice(0, 8);
  });

export const submitEnquiry = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      product_id?: string;
      product_name?: string;
      customer_name: string;
      phone: string;
      message?: string;
    }) => {
      if (!input.customer_name?.trim() || !input.phone?.trim()) {
        throw new Error("Name and phone are required");
      }

      return {
        product_id: input.product_id ?? null,
        product_name: input.product_name?.slice(0, 200) ?? null,
        customer_name: input.customer_name.slice(0, 120),
        phone: input.phone.slice(0, 30),
        message: input.message?.slice(0, 2000) ?? null,
      };
    },
  )
  .handler(async ({ data }) => {
    await dbExecute(
      `INSERT INTO enquiries (id, product_id, product_name, customer_name, phone, message, channel, status, cart_items)
       VALUES (?, ?, ?, ?, ?, ?, 'website', 'new', '[]')`,
      [
        crypto.randomUUID(),
        data.product_id,
        data.product_name,
        data.customer_name,
        data.phone,
        data.message,
      ],
    );
    void sendEnquiryNotificationEmail({
      customer_name: data.customer_name,
      phone: data.phone,
      product_name: data.product_name,
      message: data.message,
    });
    return { ok: true };
  });

/* ---------- Query options ---------- */

export const chromeQuery = queryOptions({
  queryKey: ["chrome"],
  queryFn: () => getSiteChrome(),
  staleTime: 60_000,
});

export const homeQuery = queryOptions({
  queryKey: ["home"],
  queryFn: () => getHomeData(),
  staleTime: 0,
  refetchOnMount: "always",
});

export const catalogQuery = (s: CatalogSearch) =>
  queryOptions({
    queryKey: ["catalog", s],
    queryFn: () => getCatalog({ data: s }),
    staleTime: 30_000,
  });

export const productQuery = (slug: string) =>
  queryOptions({
    queryKey: ["product", slug],
    queryFn: () => getProduct({ data: { slug } }),
    staleTime: 30_000,
  });

export const ratesQuery = queryOptions({
  queryKey: ["rates"],
  queryFn: () => getRates(),
  staleTime: 0,
  refetchOnMount: "always",
});

export const reviewsQuery = queryOptions({
  queryKey: ["reviews"],
  queryFn: () => getReviews(),
  staleTime: 60_000,
});

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Category {
  id: string;
  name: string;
  slug: string;
  group: string;
  parent_id: string | null;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  show_in_catalog: boolean;
  catalog_image_url: string | null;
  catalog_layout: string;
  catalog_sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Collection {
  id: string;
  name: string;
  slug: string;
  kind: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  storage_path: string | null;
  alt: string | null;
  sort_order: number;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  price: number;
  original_price: number | null;
  discount_pct: number;
  offer_label: string | null;
  metal: string | null;
  purity: string | null;
  gender: string | null;
  stone: string | null;
  occasions: string[];
  style: string | null;
  diamond_type: string | null;
  diamond_shape: string | null;
  diamond_carat: number | null;
  diamond_colour: string | null;
  diamond_clarity: string | null;
  cut: string | null;
  certification: string | null;
  num_stones: string | null;
  total_diamond_weight: number | null;
  product_weight: number | null;
  pricing_mode: string;
  making_charges: number;
  stone_charges: number;
  ring_sizes: string[] | null;
  description: string | null;
  tags: string[];
  featured: boolean;
  best_seller: boolean;
  is_new: boolean;
  status: string;
  stock_status: string;
  popularity: number;
  sales_count: number;
  rating: number;
  seo_title: string | null;
  seo_description: string | null;
  search_text: string | null;
  deleted_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Rate {
  key: string;
  label: string;
  unit: string;
  current_rate: number | null;
  previous_rate: number | null;
  notes: string | null;
  sort_order: number;
  source: string | null;
  source_updated_at: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface Offer {
  id: string;
  title: string;
  description: string | null;
  badge: string | null;
  image_url: string | null;
  link: string | null;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  customer_name: string;
  rating: number;
  review_text: string;
  source: string | null;
  review_date: string | null;
  is_visible: boolean;
  is_featured: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface HomepageSection {
  key: string;
  title: string;
  subtitle: string | null;
  is_visible: boolean;
  sort_order: number;
  config: Json;
  updated_at: string;
}

export interface Media {
  id: string;
  bucket: string;
  path: string;
  url: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  kind: string;
  created_by: string | null;
  created_at: string;
}

export interface Setting {
  key: string;
  value: Json;
  is_public: boolean;
  updated_at: string;
}

export interface Enquiry {
  id: string;
  product_id: string | null;
  product_name: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_address: string | null;
  customer_city: string | null;
  customer_state: string | null;
  customer_pincode: string | null;
  phone: string;
  message: string | null;
  channel: string;
  status: string;
  cart_items: Json;
  created_at: string;
  updated_at: string;
}

export type CategoryLite = Pick<Category, "id" | "name" | "slug">;

export type ProductCard = Pick<
  Product,
  | "id" | "name" | "slug" | "sku" | "price" | "original_price" | "offer_label" | "metal" | "purity"
  | "stone" | "diamond_type" | "is_new" | "best_seller" | "featured" | "stock_status" | "status" | "discount_pct"
  | "diamond_carat" | "diamond_shape"
> & {
  images: Pick<ProductImage, "id" | "url" | "alt" | "sort_order">[];
  category: CategoryLite | null;
  subcategory: CategoryLite | null;
};

export type ProductFull = Product & {
  images: ProductImage[];
  category: CategoryLite | null;
  subcategory: CategoryLite | null;
  collections: Pick<Collection, "id" | "name" | "slug" | "kind">[];
};

export type SettingsMap = Record<string, Json>;

export interface HeroSettings {
  heading: string; subtitle: string; primary_cta: string; primary_link: string;
  secondary_cta: string; secondary_link: string; video_url: string; poster_url: string;
}
export interface ContactSettings {
  business_name: string; phone: string; whatsapp: string; address_line1: string; address_line2: string;
  hours: string; email: string; rating: string; review_count: string;
}
export interface PromoSettings { text: string; visible: boolean }
export interface MapSettings { query: string; embed_url: string }
export interface AboutSettings { heading: string; body: string; image_url: string }
export interface WhyUsSettings { items: { title: string; text: string }[] }
export interface SeoSettings { title: string; description: string }

export const DEFAULT_CONTACT: ContactSettings = {
  business_name: "Shri Riddhi Siddhi Jewellers",
  phone: "8604806461",
  whatsapp: "919653069612",
  address_line1: "Badi Durga Maa Sthal, Chowk, Thatheri Bazaar",
  address_line2: "Khairabad, Sultanpur, Uttar Pradesh 228001",
  hours: "Mon – Sun: 10:30 AM – 8:30 PM",
  email: "shririddhisiddhijewellers@gmail.com",
  rating: "5.0",
  review_count: "177+",
};

export function getSetting<T>(settings: SettingsMap | undefined, key: string, fallback: T): T {
  const v = settings?.[key];
  return v && typeof v === "object" && !Array.isArray(v) ? ({ ...(fallback as object), ...(v as object) } as T) : fallback;
}

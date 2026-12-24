import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";

const COLLECTION_IMG_DIR = path.resolve("public/images/collection");

const PRODUCTS = [
  {
    name: "Aurelia Diamond Tennis Bracelet",
    slug: "aurelia-diamond-tennis-bracelet",
    sku: "SRSJ-BR-101",
    category_slug: "bracelets",
    subcategory_slug: "diamond-jewellery",
    price: 185000,
    original_price: 205000,
    offer_label: "10% OFF",
    metal: "White Gold",
    purity: "18K",
    gender: "Women",
    stone: "Diamond",
    diamond_type: "Natural Diamond",
    diamond_shape: "Round",
    diamond_carat: 2.4,
    diamond_colour: "F",
    diamond_clarity: "VVS",
    cut: "Excellent",
    certification: "IGI Certified",
    num_stones: "Multi Stone",
    total_diamond_weight: 2.4,
    product_weight: 10.8,
    making_charges: 14500,
    stone_charges: 0,
    style: "Classic",
    occasions: ["Wedding", "Anniversary", "Party", "Special Occasion"],
    tags: ["diamond bracelet", "tennis bracelet", "white gold", "igi certified", "luxury gift"],
    description:
      "A timeless line of 48 matched round brilliant natural diamonds bezel-set in lustrous 18K white gold. Engineered with an articulated four-prong setting and concealed box clasp with double safety lock for effortless drape and lasting brilliance.",
    seo_title: "Aurelia Diamond Tennis Bracelet | 18K White Gold | SRSJ Sultanpur",
    seo_description: "Shop the IGI certified 2.40 ct natural diamond tennis bracelet in 18K white gold at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 1,
    is_new: 1,
    popularity: 98,
    sales_count: 24,
    collections: ["diamond-favourites", "best-sellers", "new-arrivals", "premium-collection", "anniversary-gifts", "gifts-for-her", "premium-gifts", "party", "anniversary"],
    images: ["/images/collection/diamond-tennis-bracelet.jpg", "/images/seed/p-tennis-bracelet.jpg"],
  },
  {
    name: "Chandrika Diamond Mangalsutra",
    slug: "chandrika-diamond-mangalsutra",
    sku: "SRSJ-MS-102",
    category_slug: "mangalsutra",
    subcategory_slug: "diamond-jewellery",
    price: 78500,
    original_price: 86000,
    offer_label: "9% OFF",
    metal: "Gold",
    purity: "18K",
    gender: "Women",
    stone: "Diamond",
    diamond_type: "Natural Diamond",
    diamond_shape: "Round",
    diamond_carat: 0.62,
    diamond_colour: "F-G",
    diamond_clarity: "VS",
    cut: "Very Good",
    certification: "IGI Certified",
    num_stones: "Multi Stone",
    total_diamond_weight: 0.62,
    product_weight: 7.4,
    making_charges: 8200,
    stone_charges: 0,
    style: "Modern",
    occasions: ["Wedding", "Daily Wear", "Festival", "Anniversary"],
    tags: ["diamond mangalsutra", "modern mangalsutra", "18k gold", "daily wear", "bridal"],
    description:
      "A graceful crescent of pavé-set natural diamonds suspended on a fine 18K BIS hallmarked yellow gold chain accented with balanced black beads. Designed for seamless transition from everyday elegance to festive occasions.",
    seo_title: "Chandrika Diamond Mangalsutra | 18K Gold | SRSJ Sultanpur",
    seo_description: "Discover the modern Chandrika 18K gold natural diamond mangalsutra at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 1,
    is_new: 1,
    popularity: 95,
    sales_count: 31,
    collections: ["diamond-favourites", "best-sellers", "new-arrivals", "bridal-collection", "wedding-gifts", "gifts-for-her", "daily-wear", "wedding", "festival"],
    images: ["/images/collection/diamond-mangalsutra.jpg", "/images/seed/p-diamond-mangalsutra.jpg"],
  },
  {
    name: "Zambian Emerald Halo Drop Earrings",
    slug: "zambian-emerald-halo-drop-earrings",
    sku: "SRSJ-GM-201",
    category_slug: "earrings",
    subcategory_slug: "gemstone-jewellery",
    price: 112000,
    original_price: 124000,
    offer_label: "10% OFF",
    metal: "Gold",
    purity: "18K",
    gender: "Women",
    stone: "Emerald",
    diamond_type: "Natural Diamond",
    diamond_shape: "Pear",
    diamond_carat: 0.85,
    diamond_colour: "F",
    diamond_clarity: "VVS",
    cut: "Excellent",
    certification: "GIA & IGI Certified",
    num_stones: "Multi Stone",
    total_diamond_weight: 0.85,
    product_weight: 8.6,
    making_charges: 9800,
    stone_charges: 42000,
    style: "Halo",
    occasions: ["Wedding", "Party", "Festival", "Special Occasion"],
    tags: ["emerald earrings", "gemstone", "zambian emerald", "diamond halo", "certified"],
    description:
      "Lush pear-cut natural Zambian emeralds framed by sparkling diamond halos and suspended from sculpted 18K gold studs. Each stone is hand-matched for rich velvety green saturation and accompanied by independent gemological certification.",
    seo_title: "Zambian Emerald Halo Drop Earrings | Certified | SRSJ Sultanpur",
    seo_description: "Buy certified Zambian emerald and natural diamond drop earrings in 18K gold at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 0,
    is_new: 1,
    popularity: 92,
    sales_count: 16,
    collections: ["new-arrivals", "premium-collection", "gift-collection", "anniversary-gifts", "gifts-for-her", "party", "wedding", "special-occasion"],
    images: ["/images/collection/emerald-drop-earrings.jpg", "/images/seed/p-emerald-earrings.jpg"],
  },
  {
    name: "Burmese Ruby Royal Halo Ring",
    slug: "burmese-ruby-royal-halo-ring",
    sku: "SRSJ-GM-202",
    category_slug: "rings",
    subcategory_slug: "gemstone-jewellery",
    price: 94500,
    original_price: 105000,
    offer_label: "10% OFF",
    metal: "Gold",
    purity: "18K",
    gender: "Women",
    stone: "Ruby",
    diamond_type: "Natural Diamond",
    diamond_shape: "Oval",
    diamond_carat: 0.54,
    diamond_colour: "F",
    diamond_clarity: "VS",
    cut: "Excellent",
    certification: "IGI Certified",
    num_stones: "Multi Stone",
    total_diamond_weight: 0.54,
    product_weight: 5.2,
    making_charges: 6500,
    stone_charges: 38000,
    style: "Halo",
    occasions: ["Engagement", "Anniversary", "Party", "Festival"],
    tags: ["ruby ring", "burmese ruby", "gemstone ring", "diamond halo", "certified gemstone"],
    description:
      "A vibrant oval-cut natural Burmese ruby prized for its warm crimson glow, cradled in an 18K yellow gold halo of round brilliant diamonds. A captivating heirloom statement ring ideal for anniversaries and celebrations.",
    seo_title: "Burmese Ruby Royal Halo Ring | 18K Gold | SRSJ Sultanpur",
    seo_description: "Shop certified natural ruby and diamond halo ring in 18K gold at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 1,
    is_new: 1,
    popularity: 90,
    sales_count: 19,
    collections: ["best-sellers", "new-arrivals", "diamond-favourites", "engagement-gifts", "valentine-gifts", "gifts-for-her", "engagement", "anniversary"],
    images: ["/images/collection/ruby-diamond-ring.jpg", "/images/seed/p-ruby-ring.jpg"],
  },
  {
    name: "Ceylon Blue Sapphire Diamond Pendant",
    slug: "ceylon-blue-sapphire-diamond-pendant",
    sku: "SRSJ-GM-203",
    category_slug: "pendants",
    subcategory_slug: "gemstone-jewellery",
    price: 68000,
    original_price: 75000,
    offer_label: "9% OFF",
    metal: "White Gold",
    purity: "18K",
    gender: "Women",
    stone: "Sapphire",
    diamond_type: "Natural Diamond",
    diamond_shape: "Oval",
    diamond_carat: 0.35,
    diamond_colour: "E-F",
    diamond_clarity: "VVS",
    cut: "Excellent",
    certification: "IGI & Lab Certified",
    num_stones: "Single Stone",
    total_diamond_weight: 0.35,
    product_weight: 4.1,
    making_charges: 5200,
    stone_charges: 29500,
    style: "Classic",
    occasions: ["Birthday", "Anniversary", "Daily Wear", "Special Occasion"],
    tags: ["blue sapphire", "neelam pendant", "gemstone pendant", "white gold", "certified"],
    description:
      "An extraordinary royal blue oval Ceylon sapphire (Neelam) suspended beneath a pear-cut diamond bail in 18K white gold. Lab-certified for natural origin and untreated colour brilliance.",
    seo_title: "Ceylon Blue Sapphire Diamond Pendant | SRSJ Sultanpur",
    seo_description: "Discover certified Ceylon blue sapphire (Neelam) pendant in 18K white gold at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 0,
    is_new: 1,
    popularity: 88,
    sales_count: 14,
    collections: ["new-arrivals", "gift-collection", "birthday-gifts", "gifts-for-her", "special-occasion", "daily-wear"],
    images: ["/images/collection/blue-sapphire-pendant.jpg", "/images/seed/p-halo-pendant.jpg"],
  },
  {
    name: "South Sea Pearl & Diamond Clasp Necklace",
    slug: "south-sea-pearl-diamond-clasp-necklace",
    sku: "SRSJ-GM-204",
    category_slug: "necklaces",
    subcategory_slug: "gemstone-jewellery",
    price: 129000,
    original_price: 142000,
    offer_label: "9% OFF",
    metal: "Gold",
    purity: "18K",
    gender: "Women",
    stone: "Pearl",
    diamond_type: "Diamond + Gemstone",
    diamond_shape: "Round",
    diamond_carat: 0.42,
    diamond_colour: "F",
    diamond_clarity: "VS",
    cut: "Very Good",
    certification: "Certified Natural Pearl",
    num_stones: "Multi Stone",
    total_diamond_weight: 0.42,
    product_weight: 28.5,
    making_charges: 11000,
    stone_charges: 72000,
    style: "Classic",
    occasions: ["Wedding", "Anniversary", "Special Occasion", "Party"],
    tags: ["pearl necklace", "south sea pearl", "gemstone", "classic jewellery", "gift"],
    description:
      "Individually hand-knotted luminous South Sea pearls graduating harmoniously to an ornate 18K yellow gold and natural diamond filigree clasp. Pure timeless grace crafted for heirloom collections.",
    seo_title: "South Sea Pearl & Diamond Clasp Necklace | SRSJ Sultanpur",
    seo_description: "Shop certified South Sea pearl strand necklace with 18K gold diamond clasp at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 1,
    is_new: 1,
    popularity: 91,
    sales_count: 11,
    collections: ["best-sellers", "premium-collection", "gift-collection", "wedding-gifts", "gifts-for-her", "wedding", "special-occasion"],
    images: ["/images/collection/south-sea-pearl-necklace.jpg", "/images/seed/p-pearl-necklace.jpg"],
  },
  {
    name: "Rajwada 22K Antique Gold Temple Choker",
    slug: "rajwada-22k-antique-gold-temple-choker",
    sku: "SRSJ-GD-301",
    category_slug: "gold-jewellery",
    subcategory_slug: "necklaces",
    price: 245000,
    original_price: 262000,
    offer_label: "BIS HALLMARKED",
    metal: "Gold",
    purity: "22K",
    gender: "Women",
    stone: null,
    diamond_type: null,
    product_weight: 29.8,
    making_charges: 26500,
    stone_charges: 0,
    style: "Traditional",
    occasions: ["Wedding", "Festival", "Special Occasion"],
    tags: ["gold choker", "22k gold", "antique gold", "temple jewellery", "bis hallmarked"],
    description:
      "Hand-crafted in 22K BIS hallmarked yellow gold with intricate lotus and temple floral embossing finished in a warm antique patina. A regal statement choker ideal for weddings and grand festive gatherings.",
    seo_title: "Rajwada 22K Antique Gold Temple Choker | SRSJ Sultanpur",
    seo_description: "Shop BIS hallmarked 22K antique gold temple choker necklace at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 1,
    is_new: 1,
    popularity: 96,
    sales_count: 18,
    collections: ["best-sellers", "new-arrivals", "bridal-collection", "premium-collection", "festival-gifts", "wedding-gifts", "wedding", "festival"],
    images: ["/images/collection/antique-gold-choker.jpg", "/images/seed/banner-gold.jpg"],
  },
  {
    name: "Maharani Kundan Bridal Jewellery Set",
    slug: "maharani-kundan-bridal-jewellery-set",
    sku: "SRSJ-BR-302",
    category_slug: "bridal-jewellery",
    subcategory_slug: "gold-jewellery",
    price: 495000,
    original_price: 535000,
    offer_label: "BRIDAL SIGNATURE",
    metal: "Gold",
    purity: "22K",
    gender: "Women",
    stone: null,
    diamond_type: null,
    product_weight: 62.4,
    making_charges: 48000,
    stone_charges: 0,
    style: "Traditional",
    occasions: ["Wedding", "Special Occasion", "Festival"],
    tags: ["bridal set", "kundan jewellery", "22k gold bridal", "wedding necklace", "jhumka", "maang tikka"],
    description:
      "A complete heirloom bridal ensemble crafted in 22K BIS hallmarked gold featuring a grand Kundan choker necklace, matching chandelier jhumka earrings, and ornate maang tikka — curated for unforgettable wedding moments.",
    seo_title: "Maharani Kundan Bridal Jewellery Set | 22K Gold | SRSJ Sultanpur",
    seo_description: "Explore the royal 22K gold Maharani Kundan bridal set with jhumkas and maang tikka at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 1,
    is_new: 1,
    popularity: 99,
    sales_count: 9,
    collections: ["bridal-collection", "best-sellers", "premium-collection", "wedding-gifts", "premium-gifts", "wedding", "special-occasion"],
    images: ["/images/collection/royal-bridal-set.jpg", "/images/seed/p-gold-bridal-set.jpg"],
  },
  {
    name: "Surya 22K Men's Curb Link Gold Chain",
    slug: "surya-22k-mens-curb-link-gold-chain",
    sku: "SRSJ-MN-303",
    category_slug: "chains",
    subcategory_slug: "mens-jewellery",
    price: 162000,
    original_price: 172000,
    offer_label: "BIS HALLMARKED",
    metal: "Gold",
    purity: "22K",
    gender: "Men",
    stone: null,
    diamond_type: null,
    product_weight: 20.5,
    making_charges: 14400,
    stone_charges: 0,
    style: "Classic",
    occasions: ["Daily Wear", "Festival", "Wedding", "Birthday"],
    tags: ["mens gold chain", "22k chain", "curb link", "gifts for him", "bis hallmarked"],
    description:
      "A bold, solid-link 22K BIS hallmarked yellow gold curb chain diamond-cut for crisp specular sheen and everyday durability. Finished with a heavy-duty reinforced lobster clasp.",
    seo_title: "Surya 22K Men's Curb Link Gold Chain | SRSJ Sultanpur",
    seo_description: "Buy solid BIS hallmarked 22K yellow gold men's curb link chain at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 1,
    is_new: 1,
    popularity: 93,
    sales_count: 27,
    collections: ["best-sellers", "new-arrivals", "gift-collection", "gifts-for-him", "birthday-gifts", "festival-gifts", "daily-wear"],
    images: ["/images/collection/mens-gold-chain.jpg", "/images/seed/p-mens-gold-chain.jpg"],
  },
  {
    name: "Veda 22K Gold Filigree Bangles (Pair)",
    slug: "veda-22k-gold-filigree-bangles-pair",
    sku: "SRSJ-BG-304",
    category_slug: "bangles",
    subcategory_slug: "gold-jewellery",
    price: 198000,
    original_price: 212000,
    offer_label: "BIS HALLMARKED",
    metal: "Gold",
    purity: "22K",
    gender: "Women",
    stone: null,
    diamond_type: null,
    product_weight: 24.6,
    making_charges: 20800,
    stone_charges: 0,
    style: "Traditional",
    occasions: ["Wedding", "Festival", "Anniversary", "Daily Wear"],
    tags: ["gold bangles", "22k bangles", "filigree", "bridal bangles", "bis hallmarked"],
    description:
      "A classic pair of 22K BIS hallmarked gold bangles delicately carved with floral jaali filigree motifs and smoothly rounded interiors for comfortable all-day wear.",
    seo_title: "Veda 22K Gold Filigree Bangles Pair | SRSJ Sultanpur",
    seo_description: "Shop BIS hallmarked 22K yellow gold filigree bangles at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 1,
    is_new: 0,
    popularity: 90,
    sales_count: 22,
    collections: ["best-sellers", "bridal-collection", "wedding-gifts", "festival-gifts", "gifts-for-her", "wedding", "festival"],
    images: ["/images/collection/gold-filigree-bangles.jpg", "/images/seed/p-gold-bangles.jpg"],
  },
  {
    name: "Minimalist 925 Sterling Silver Cuff Bracelet",
    slug: "minimalist-925-sterling-silver-cuff-bracelet",
    sku: "SRSJ-SL-401",
    category_slug: "silver-jewellery",
    subcategory_slug: "bracelets",
    price: 6800,
    original_price: 7900,
    offer_label: "14% OFF",
    metal: "Silver",
    purity: "925",
    gender: "Unisex",
    stone: null,
    diamond_type: null,
    product_weight: 22.0,
    making_charges: 1800,
    stone_charges: 0,
    style: "Contemporary",
    occasions: ["Daily Wear", "Birthday", "Party", "Festival"],
    tags: ["silver bracelet", "925 sterling silver", "minimalist cuff", "unisex gift", "under 25000"],
    description:
      "Refined everyday luxury crafted in hallmarked 925 sterling silver with a delicate satin finish, anti-tarnish rhodium plating, and smooth beveled edges suitable for both men and women.",
    seo_title: "Minimalist 925 Sterling Silver Cuff Bracelet | SRSJ Sultanpur",
    seo_description: "Shop hallmarked 925 sterling silver minimalist cuff bracelet at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 0,
    best_seller: 0,
    is_new: 1,
    popularity: 84,
    sales_count: 15,
    collections: ["new-arrivals", "gift-collection", "birthday-gifts", "gifts-for-him", "gifts-for-her", "daily-wear", "party"],
    images: ["/images/collection/sterling-silver-bracelet.jpg", "/images/seed/p-diamond-bangle.jpg"],
  },
  {
    name: "Tara Kids 22K Gold Star & Pearl Pendant",
    slug: "tara-kids-22k-gold-star-pearl-pendant",
    sku: "SRSJ-KD-501",
    category_slug: "kids-jewellery",
    subcategory_slug: "gold-jewellery",
    price: 21500,
    original_price: 23500,
    offer_label: "9% OFF",
    metal: "Gold",
    purity: "22K",
    gender: "Unisex",
    stone: "Pearl",
    diamond_type: null,
    product_weight: 2.6,
    making_charges: 2600,
    stone_charges: 1200,
    style: "Classic",
    occasions: ["Birthday", "Festival", "Daily Wear"],
    tags: ["kids jewellery", "baby gold pendant", "22k gold", "birthday gift", "under 25000"],
    description:
      "A charming keepsake crafted in skin-safe 22K BIS hallmarked gold featuring a smoothly rounded star pendant kissed with a tiny lustrous white pearl — designed with child-safe edges for birthdays and naming ceremonies.",
    seo_title: "Tara Kids 22K Gold Star & Pearl Pendant | SRSJ Sultanpur",
    seo_description: "Buy delicate 22K gold star and pearl kids pendant at Shri Riddhi Siddhi Jewellers, Sultanpur.",
    featured: 1,
    best_seller: 0,
    is_new: 1,
    popularity: 86,
    sales_count: 12,
    collections: ["new-arrivals", "gift-collection", "birthday-gifts", "festival-gifts", "birthday", "festival"],
    images: ["/images/collection/kids-gold-pendant.jpg", "/images/seed/p-solitaire-pendant.jpg"],
  },
];

const REVIEWS = [
  {
    customer_name: "Priya Srivastava",
    rating: 5,
    review_text:
      "Bought my bridal diamond mangalsutra and solitaire ring from Shri Riddhi Siddhi Jewellers. Genuine IGI certificates, transparent pricing, and very warm hospitality.",
    source: "Google",
    review_date: "2026-10-12",
    is_featured: 1,
    sort_order: 1,
  },
  {
    customer_name: "Anurag Verma",
    rating: 5,
    review_text:
      "Best jewellery showroom in Sultanpur! Purchased a 22K gold chain and bangles for my sister's wedding. Exact BIS hallmarking and honest making charges.",
    source: "Google",
    review_date: "2026-10-28",
    is_featured: 1,
    sort_order: 2,
  },
  {
    customer_name: "Neha Tiwari",
    rating: 5,
    review_text:
      "Their Zambian emerald earrings and diamond collection are stunning. The staff patiently helped me compare diamond clarity and colour before deciding.",
    source: "Google",
    review_date: "2026-11-05",
    is_featured: 1,
    sort_order: 3,
  },
  {
    customer_name: "Rajesh Agarwal",
    rating: 5,
    review_text:
      "Our family has trusted Shri Riddhi Siddhi Jewellers for years. Transparent daily gold rates, authentic certified gemstones, and impeccable finishing.",
    source: "Google",
    review_date: "2026-11-18",
    is_featured: 1,
    sort_order: 4,
  },
  {
    customer_name: "Kavita Singh",
    rating: 5,
    review_text:
      "Ordered a diamond tennis bracelet as an anniversary gift. The craftsmanship looks truly international and packaging felt very luxurious.",
    source: "Google",
    review_date: "2026-12-01",
    is_featured: 0,
    sort_order: 5,
  },
  {
    customer_name: "Vikram Mishra",
    rating: 5,
    review_text:
      "Picked up a certified Ceylon blue sapphire pendant and a tiny 22K gold star pendant for my daughter. Smooth experience from showroom visit to billing.",
    source: "Google",
    review_date: "2026-12-10",
    is_featured: 0,
    sort_order: 6,
  },
];

const CATEGORY_IMAGE_UPDATES = {
  bracelets: "/images/collection/diamond-tennis-bracelet.jpg",
  mangalsutra: "/images/collection/diamond-mangalsutra.jpg",
  earrings: "/images/collection/emerald-drop-earrings.jpg",
  necklaces: "/images/collection/south-sea-pearl-necklace.jpg",
  pendants: "/images/collection/blue-sapphire-pendant.jpg",
  chains: "/images/collection/mens-gold-chain.jpg",
  "mens-jewellery": "/images/collection/mens-gold-chain.jpg",
  "kids-jewellery": "/images/collection/kids-gold-pendant.jpg",
  bangles: "/images/collection/gold-filigree-bangles.jpg",
  "gold-jewellery": "/images/collection/antique-gold-choker.jpg",
  "bridal-jewellery": "/images/collection/royal-bridal-set.jpg",
  "gemstone-jewellery": "/images/collection/emerald-drop-earrings.jpg",
  "silver-jewellery": "/images/collection/sterling-silver-bracelet.jpg",
};

const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  charset: "utf8mb4",
});

try {
  // 1) Register all new collection images in `media`
  const files = await fs.readdir(COLLECTION_IMG_DIR);
  for (const file of files) {
    if (!/\.(jpg|jpeg|png|webp)$/i.test(file)) continue;
    const stat = await fs.stat(path.join(COLLECTION_IMG_DIR, file));
    const storagePath = `collection/${file}`;
    const url = `/images/collection/${file}`;
    await conn.execute(
      `INSERT INTO media (id, bucket, path, url, file_name, mime_type, size_bytes, kind)
       VALUES (?, 'media', ?, ?, ?, 'image/jpeg', ?, 'product')
       ON DUPLICATE KEY UPDATE url = VALUES(url), size_bytes = VALUES(size_bytes)`,
      [crypto.randomUUID(), storagePath, url, file, stat.size],
    );
  }
  console.log(`✓ Registered ${files.length} images from /images/collection/ into media table`);

  // 2) Load category & collection maps
  const [catRows] = await conn.query("SELECT id, slug, name FROM categories");
  const catBySlug = new Map(catRows.map((c) => [c.slug, c]));

  const [colRows] = await conn.query("SELECT id, slug FROM collections");
  const colBySlug = new Map(colRows.map((c) => [c.slug, c.id]));

  // 3) Upsert all 12 detailed products
  for (const p of PRODUCTS) {
    const cat = catBySlug.get(p.category_slug);
    const sub = p.subcategory_slug ? catBySlug.get(p.subcategory_slug) : null;

    const searchText = [
      p.name,
      p.sku,
      p.metal,
      p.purity,
      p.gender,
      p.stone,
      p.diamond_type,
      p.diamond_shape,
      p.style,
      p.description,
      ...(p.tags ?? []),
      ...(p.occasions ?? []),
      cat?.name,
      sub?.name,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const [[existing]] = await conn.execute("SELECT id FROM products WHERE slug = ? LIMIT 1", [
      p.slug,
    ]);
    const productId = existing?.id ?? crypto.randomUUID();

    if (existing) {
      await conn.execute(
        `UPDATE products SET
          name = ?, sku = ?, category_id = ?, subcategory_id = ?,
          price = ?, original_price = ?, offer_label = ?,
          metal = ?, purity = ?, gender = ?, stone = ?, occasions = ?, style = ?,
          diamond_type = ?, diamond_shape = ?, diamond_carat = ?, diamond_colour = ?,
          diamond_clarity = ?, cut = ?, certification = ?, num_stones = ?,
          total_diamond_weight = ?, product_weight = ?, making_charges = ?, stone_charges = ?,
          pricing_mode = 'fixed', description = ?, tags = ?,
          featured = ?, best_seller = ?, is_new = ?, status = 'published', stock_status = 'in_stock',
          popularity = ?, sales_count = ?, rating = 5.0,
          seo_title = ?, seo_description = ?, search_text = ?, deleted_at = NULL
         WHERE id = ?`,
        [
          p.name,
          p.sku,
          cat?.id ?? null,
          sub?.id ?? null,
          p.price,
          p.original_price ?? null,
          p.offer_label ?? null,
          p.metal ?? null,
          p.purity ?? null,
          p.gender ?? null,
          p.stone ?? null,
          JSON.stringify(p.occasions ?? []),
          p.style ?? null,
          p.diamond_type ?? null,
          p.diamond_shape ?? null,
          p.diamond_carat ?? null,
          p.diamond_colour ?? null,
          p.diamond_clarity ?? null,
          p.cut ?? null,
          p.certification ?? null,
          p.num_stones ?? null,
          p.total_diamond_weight ?? null,
          p.product_weight ?? null,
          p.making_charges ?? 0,
          p.stone_charges ?? 0,
          p.description,
          JSON.stringify(p.tags ?? []),
          p.featured,
          p.best_seller,
          p.is_new,
          p.popularity,
          p.sales_count,
          p.seo_title,
          p.seo_description,
          searchText,
          productId,
        ],
      );
      console.log(`  ↻ Updated: ${p.name}`);
    } else {
      await conn.execute(
        `INSERT INTO products (
          id, name, slug, sku, category_id, subcategory_id,
          price, original_price, offer_label,
          metal, purity, gender, stone, occasions, style,
          diamond_type, diamond_shape, diamond_carat, diamond_colour,
          diamond_clarity, cut, certification, num_stones,
          total_diamond_weight, product_weight, making_charges, stone_charges,
          pricing_mode, description, tags,
          featured, best_seller, is_new, status, stock_status,
          popularity, sales_count, rating,
          seo_title, seo_description, search_text
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          'fixed', ?, ?,
          ?, ?, ?, 'published', 'in_stock',
          ?, ?, 5.0,
          ?, ?, ?
        )`,
        [
          productId,
          p.name,
          p.slug,
          p.sku,
          cat?.id ?? null,
          sub?.id ?? null,
          p.price,
          p.original_price ?? null,
          p.offer_label ?? null,
          p.metal ?? null,
          p.purity ?? null,
          p.gender ?? null,
          p.stone ?? null,
          JSON.stringify(p.occasions ?? []),
          p.style ?? null,
          p.diamond_type ?? null,
          p.diamond_shape ?? null,
          p.diamond_carat ?? null,
          p.diamond_colour ?? null,
          p.diamond_clarity ?? null,
          p.cut ?? null,
          p.certification ?? null,
          p.num_stones ?? null,
          p.total_diamond_weight ?? null,
          p.product_weight ?? null,
          p.making_charges ?? 0,
          p.stone_charges ?? 0,
          p.description,
          JSON.stringify(p.tags ?? []),
          p.featured,
          p.best_seller,
          p.is_new,
          p.popularity,
          p.sales_count,
          p.seo_title,
          p.seo_description,
          searchText,
        ],
      );
      console.log(`  ✓ Created: ${p.name}`);
    }

    // Replace product_images with crisp new image gallery
    await conn.execute("DELETE FROM product_images WHERE product_id = ?", [productId]);
    for (const [idx, url] of p.images.entries()) {
      const storagePath = url.startsWith("/images/collection/")
        ? `collection/${path.basename(url)}`
        : `products/${path.basename(url)}`;
      await conn.execute(
        "INSERT INTO product_images (id, product_id, url, storage_path, alt, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
        [crypto.randomUUID(), productId, url, storagePath, p.name, idx],
      );
    }

    // Link collections
    await conn.execute("DELETE FROM product_collections WHERE product_id = ?", [productId]);
    for (const [idx, cslug] of p.collections.entries()) {
      const cid = colBySlug.get(cslug);
      if (cid) {
        await conn.execute(
          "INSERT IGNORE INTO product_collections (product_id, collection_id, sort_order) VALUES (?, ?, ?)",
          [productId, cid, idx],
        );
      }
    }
  }

  // 4) Update category showcase images with the new studio photos
  for (const [slug, url] of Object.entries(CATEGORY_IMAGE_UPDATES)) {
    await conn.execute(
      "UPDATE categories SET image_url = ?, catalog_image_url = ? WHERE slug = ?",
      [url, url, slug],
    );
  }
  console.log(`✓ Updated ${Object.keys(CATEGORY_IMAGE_UPDATES).length} categories with new studio images`);

  // 5) Seed 6 visible customer reviews if table is empty
  const [[revCount]] = await conn.query("SELECT COUNT(*) AS c FROM reviews");
  if (revCount.c === 0) {
    for (const r of REVIEWS) {
      await conn.execute(
        `INSERT INTO reviews (id, customer_name, rating, review_text, source, review_date, is_visible, is_featured, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          crypto.randomUUID(),
          r.customer_name,
          r.rating,
          r.review_text,
          r.source,
          r.review_date,
          r.is_featured,
          r.sort_order,
        ],
      );
    }
    console.log(`✓ Seeded ${REVIEWS.length} visible 5-star customer reviews`);
  } else {
    console.log(`  (skipped reviews seed: ${revCount.c} already exist)`);
  }

  // 6) Final summary
  const [catStats] = await conn.query(`
    SELECT c.slug, c.\`group\`,
           (SELECT COUNT(*) FROM products p WHERE (p.category_id = c.id OR p.subcategory_id = c.id) AND p.status='published' AND p.deleted_at IS NULL) AS pub_cnt
    FROM categories c
    ORDER BY c.\`group\`, c.sort_order
  `);
  console.log("\n=== UPDATED CATEGORY COUNTS ===");
  for (const c of catStats) console.log(`  [${c.group}] ${c.slug.padEnd(22)} : ${c.pub_cnt}`);

  const [[flags]] = await conn.query(`
    SELECT
      SUM(CASE WHEN status='published' AND deleted_at IS NULL THEN 1 ELSE 0 END) AS total_published,
      SUM(CASE WHEN status='published' AND deleted_at IS NULL AND metal='Gold' AND diamond_type IS NULL THEN 1 ELSE 0 END) AS gold_only,
      SUM(CASE WHEN status='published' AND deleted_at IS NULL AND stone IN ('Ruby','Emerald','Sapphire','Pearl','Gemstone','Diamond + Gemstone') THEN 1 ELSE 0 END) AS gems,
      (SELECT COUNT(*) FROM reviews WHERE is_visible=1) AS visible_reviews
    FROM products
  `);
  console.log("\n=== HOMEPAGE SECTION STATS ===\n", flags);
} finally {
  await conn.end();
}

-- Shri Riddhi Siddhi Jewellers — Baseline Seed Data for MySQL
-- Safe to run multiple times (uses INSERT IGNORE / ON DUPLICATE KEY UPDATE).

SET NAMES utf8mb4;

-- ========== CATEGORIES ==========
INSERT IGNORE INTO `categories` (`id`, `name`, `slug`, `group`, `sort_order`, `description`, `is_active`, `show_in_catalog`, `catalog_layout`, `catalog_sort_order`) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Gold Jewellery', 'gold-jewellery', 'material', 1, 'Timeless 22K & 18K gold designs', 1, 1, 'standard', 1),
  ('10000000-0000-4000-8000-000000000002', 'Diamond Jewellery', 'diamond-jewellery', 'material', 2, 'Certified natural diamonds', 1, 1, 'standard', 2),
  ('10000000-0000-4000-8000-000000000003', 'Solitaire Jewellery', 'solitaire-jewellery', 'material', 3, 'Single-stone statements', 1, 1, 'standard', 3),
  ('10000000-0000-4000-8000-000000000004', 'Gemstone Jewellery', 'gemstone-jewellery', 'material', 4, 'Ruby, emerald, sapphire & pearl', 1, 1, 'standard', 4),
  ('10000000-0000-4000-8000-000000000005', 'Bridal Jewellery', 'bridal-jewellery', 'material', 5, 'Heirloom sets for the big day', 1, 1, 'standard', 5),
  ('10000000-0000-4000-8000-000000000006', 'Silver Jewellery', 'silver-jewellery', 'material', 6, 'Everyday sterling silver', 1, 1, 'standard', 6),
  ('10000000-0000-4000-8000-000000000010', 'Rings', 'rings', 'type', 10, NULL, 1, 1, 'standard', 10),
  ('10000000-0000-4000-8000-000000000011', 'Necklaces', 'necklaces', 'type', 11, NULL, 1, 1, 'standard', 11),
  ('10000000-0000-4000-8000-000000000012', 'Earrings', 'earrings', 'type', 12, NULL, 1, 1, 'standard', 12),
  ('10000000-0000-4000-8000-000000000013', 'Pendants', 'pendants', 'type', 13, NULL, 1, 1, 'standard', 13),
  ('10000000-0000-4000-8000-000000000014', 'Bracelets', 'bracelets', 'type', 14, NULL, 1, 1, 'standard', 14),
  ('10000000-0000-4000-8000-000000000015', 'Bangles', 'bangles', 'type', 15, NULL, 1, 1, 'standard', 15),
  ('10000000-0000-4000-8000-000000000016', 'Mangalsutra', 'mangalsutra', 'type', 16, NULL, 1, 1, 'standard', 16),
  ('10000000-0000-4000-8000-000000000017', 'Nose Pins', 'nose-pins', 'type', 17, NULL, 1, 1, 'standard', 17),
  ('10000000-0000-4000-8000-000000000018', 'Chains', 'chains', 'type', 18, NULL, 1, 1, 'standard', 18),
  ('10000000-0000-4000-8000-000000000019', 'Men''s Jewellery', 'mens-jewellery', 'type', 19, NULL, 1, 1, 'standard', 19),
  ('10000000-0000-4000-8000-000000000020', 'Kids Jewellery', 'kids-jewellery', 'type', 20, NULL, 1, 1, 'standard', 20);

-- ========== COLLECTIONS ==========
INSERT IGNORE INTO `collections` (`id`, `name`, `slug`, `kind`, `sort_order`, `description`, `is_active`) VALUES
  ('20000000-0000-4000-8000-000000000001', 'New Arrivals', 'new-arrivals', 'collection', 1, 'Fresh from the atelier', 1),
  ('20000000-0000-4000-8000-000000000002', 'Best Sellers', 'best-sellers', 'collection', 2, 'Loved by Sultanpur', 1),
  ('20000000-0000-4000-8000-000000000003', 'Diamond Favourites', 'diamond-favourites', 'collection', 3, 'Our most admired diamond pieces', 1),
  ('20000000-0000-4000-8000-000000000004', 'Solitaire Collection', 'solitaire-collection', 'collection', 4, 'One stone. Infinite meaning.', 1),
  ('20000000-0000-4000-8000-000000000005', 'Bridal Collection', 'bridal-collection', 'collection', 5, 'For the most precious day', 1),
  ('20000000-0000-4000-8000-000000000006', 'Gift Collection', 'gift-collection', 'collection', 6, 'Thoughtfully chosen', 1),
  ('20000000-0000-4000-8000-000000000007', 'Premium Collection', 'premium-collection', 'collection', 7, 'The finest we make', 1),
  ('20000000-0000-4000-8000-000000000011', 'Wedding', 'wedding', 'occasion', 1, NULL, 1),
  ('20000000-0000-4000-8000-000000000012', 'Engagement', 'engagement', 'occasion', 2, NULL, 1),
  ('20000000-0000-4000-8000-000000000013', 'Anniversary', 'anniversary', 'occasion', 3, NULL, 1),
  ('20000000-0000-4000-8000-000000000014', 'Birthday', 'birthday', 'occasion', 4, NULL, 1),
  ('20000000-0000-4000-8000-000000000015', 'Festival', 'festival', 'occasion', 5, NULL, 1),
  ('20000000-0000-4000-8000-000000000016', 'Daily Wear', 'daily-wear', 'occasion', 6, NULL, 1),
  ('20000000-0000-4000-8000-000000000017', 'Party', 'party', 'occasion', 7, NULL, 1),
  ('20000000-0000-4000-8000-000000000018', 'Special Occasion', 'special-occasion', 'occasion', 8, NULL, 1),
  ('20000000-0000-4000-8000-000000000021', 'Birthday Gifts', 'birthday-gifts', 'gift', 1, NULL, 1),
  ('20000000-0000-4000-8000-000000000022', 'Anniversary Gifts', 'anniversary-gifts', 'gift', 2, NULL, 1),
  ('20000000-0000-4000-8000-000000000023', 'Wedding Gifts', 'wedding-gifts', 'gift', 3, NULL, 1),
  ('20000000-0000-4000-8000-000000000024', 'Engagement Gifts', 'engagement-gifts', 'gift', 4, NULL, 1),
  ('20000000-0000-4000-8000-000000000025', 'Festival Gifts', 'festival-gifts', 'gift', 5, NULL, 1),
  ('20000000-0000-4000-8000-000000000026', 'Valentine Gifts', 'valentine-gifts', 'gift', 6, NULL, 1),
  ('20000000-0000-4000-8000-000000000027', 'Gifts For Her', 'gifts-for-her', 'gift', 7, NULL, 1),
  ('20000000-0000-4000-8000-000000000028', 'Gifts For Him', 'gifts-for-him', 'gift', 8, NULL, 1),
  ('20000000-0000-4000-8000-000000000029', 'Premium Gifts', 'premium-gifts', 'gift', 11, NULL, 1);

-- ========== RATES ==========
INSERT IGNORE INTO `rates` (`key`, `label`, `unit`, `current_rate`, `previous_rate`, `notes`, `sort_order`) VALUES
  ('gold_24k', '24K Gold', 'per gram', 7850.00, 7810.00, NULL, 1),
  ('gold_22k', '22K Gold', 'per gram', 7200.00, 7160.00, NULL, 2),
  ('gold_18k', '18K Gold', 'per gram', 5900.00, 5870.00, NULL, 3),
  ('silver', 'Silver', 'per gram', 98.00, 96.00, NULL, 4),
  ('diamond_start', 'Diamond Jewellery Starting Price', 'starting from', 12500.00, NULL, 'Diamond jewellery is priced per piece. Final value depends on carat, cut, colour, clarity, certification and setting.', 5),
  ('diamond_per_carat', 'Diamond Price Per Carat', 'per carat (indicative)', 85000.00, NULL, 'Diamond jewellery is priced per piece. Final value depends on carat, cut, colour, clarity, certification and setting.', 6);

-- ========== HOMEPAGE SECTIONS ==========
INSERT IGNORE INTO `homepage_sections` (`key`, `title`, `subtitle`, `sort_order`, `is_visible`, `config`) VALUES
  ('hero', 'Hero', NULL, 0, 1, '{}'),
  ('diamond_intro', 'Diamond Jewellery', 'Brilliance, certified. Discover diamonds chosen for fire, cut and character.', 1, 1, '{}'),
  ('shop_diamond_jewellery', 'Shop Diamond Jewellery', 'Rings, necklaces, earrings, pendants, bracelets and bangles', 2, 1, '{}'),
  ('diamond_favourites', 'Diamond Favourites', 'Our most admired diamond pieces', 3, 1, '{}'),
  ('shop_by_price', 'Shop By Price', 'Find the perfect piece within your budget', 4, 1, '{}'),
  ('shop_by_diamond_type', 'Shop By Diamond Type', 'Natural, solitaire and diamond with gemstones', 5, 1, '{}'),
  ('shop_by_occasion', 'Shop By Occasion', 'Jewellery for every celebration', 6, 1, '{}'),
  ('best_sellers', 'Best Selling Diamonds', 'Loved by our customers', 7, 1, '{}'),
  ('solitaire', 'Solitaire Collection', 'One stone. Infinite meaning.', 8, 1, '{}'),
  ('gold', 'Gold Jewellery', 'Timeless 22K and 18K designs', 9, 1, '{}'),
  ('gemstones', 'Certified Gemstones', 'Ruby, emerald, sapphire and pearl', 10, 1, '{}'),
  ('gifts', 'Gifts', 'Thoughtful jewellery for every occasion', 11, 1, '{}'),
  ('why_us', 'Why Choose Us', 'Trusted by Sultanpur for generations', 12, 1, '{}'),
  ('about', 'About The Showroom', NULL, 13, 1, '{}'),
  ('reviews', 'What Our Customers Say', 'Rated 5.0 on Google', 14, 1, '{}'),
  ('location', 'Visit Our Showroom', NULL, 15, 1, '{}'),
  ('contact', 'Get In Touch', NULL, 16, 1, '{}');

-- ========== SETTINGS ==========
INSERT IGNORE INTO `settings` (`key`, `value`, `is_public`) VALUES
  ('promo_bar', '{"text":"Exclusive Jewellery Offers | Certified Diamonds | Visit Our Sultanpur Showroom","visible":true}', 1),
  ('hero', '{"heading":"Elegance That Lasts Forever","subtitle":"Discover exquisite jewellery, diamonds and certified gemstones crafted for life''s most precious moments.","primary_cta":"Explore Collection","primary_link":"/jewellery","secondary_cta":"Visit Our Showroom","secondary_link":"/contact","video_url":"","poster_url":""}', 1),
  ('contact', '{"business_name":"Shri Riddhi Siddhi Jewellers","phone":"096530 69612","whatsapp":"919653069612","address_line1":"Badi Durga Maa Sthal, Chowk, Thatheri Bazaar","address_line2":"Khairabad, Sultanpur, Uttar Pradesh 228001","hours":"Mon – Sun: 10:30 AM – 8:30 PM","email":"shririddhisiddhijewellers@gmail.com","rating":"5.0","review_count":"177+"}', 1),
  ('map', '{"query":"Shri Riddhi Siddhi Jewellers, Thatheri Bazaar, Khairabad, Sultanpur, Uttar Pradesh 228001","embed_url":""}', 1),
  ('about', '{"heading":"A Legacy Of Trust In Sultanpur","body":"Located at Badi Durga Maa Sthal in the heart of Thatheri Bazaar, Shri Riddhi Siddhi Jewellers has served families across Sultanpur with certified diamonds, hallmarked gold and genuine gemstones. Every piece is selected for purity, craftsmanship and lasting value.","image_url":""}', 1),
  ('why_us', '{"items":[{"title":"Certified Diamonds","text":"Every diamond comes with an authentic certificate."},{"title":"BIS Hallmarked Gold","text":"Guaranteed purity in every gram."},{"title":"Genuine Gemstones","text":"Ruby, emerald, sapphire and pearl."},{"title":"Transparent Pricing","text":"Daily updated rates, no hidden charges."}]}', 1),
  ('seo', '{"title":"Shri Riddhi Siddhi Jewellers | Jewellery Showroom in Sultanpur","description":"Discover premium gold, diamond jewellery and certified gemstones at Shri Riddhi Siddhi Jewellers in Sultanpur, Uttar Pradesh."}', 1);

export interface TriText {
  fa: string;
  en: string;
  tr: string;
}

export interface ColourItem {
  hex: string;
  fa: string;
  en: string;
  tr: string;
}

export interface CollectionDTO {
  id: string;
  name: string;
  season: TriText;
  accent: string;
  accent2: string;
  img: string;
  lede: TriText;
  body: TriText;
  sortOrder?: number;
}

export interface CategoryDTO {
  id: string;
  name: TriText;
  img?: string;
  sortOrder?: number;
}

export interface ProductDTO {
  id: string;
  name: TriText;
  cat: string;
  col: string;
  brand?: string;
  unit?: string;
  price: number;
  comparePrice?: number;
  discountPercent?: number;
  stockQty?: number;
  isAmazing?: boolean;
  images: string[];
  sizes: string[];
  soldout: string[];
  fit: "true" | "small" | "relaxed";
  badge: "" | "new" | "campaign" | "bestseller" | "restock" | "last";
  colours: ColourItem[];
  note: TriText;
  detail: TriText;
  fabric: TriText;
  care: TriText;
  visible: boolean;
  sortOrder?: number;
  avgRating?: number;
  reviewCount?: number;
}

export interface ReviewDTO {
  id: number;
  product_id: string;
  product_name?: TriText;
  user_id?: number | null;
  author_name: string;
  author_avatar: string;
  rating: number;
  title: string;
  body: string;
  verified_purchase: boolean;
  approved: boolean;
  admin_reply: string;
  created_at: number;
}

export interface CouponDTO {
  id: number;
  code: string;
  kind: "percent" | "fixed";
  value: number;
  min_order: number;
  max_discount: number;
  usage_limit: number;
  used_count: number;
  expires_at?: number | null;
  active: boolean;
  created_at: number;
}

export type BannerSlot = "hero" | "promo_top" | "promo_bottom";

export interface BannerDTO {
  id: number;
  slot: BannerSlot;
  title: string;
  img: string;
  href: string;
  visible: boolean;
  sortOrder: number;
  created_at?: number;
}

export interface StoryDTO {
  id: string;
  col: string;
  img: string;
  title: TriText;
  caption: TriText;
  items: string[];
  visible?: boolean;
  sortOrder?: number;
}

export interface FitMeasurements {
  bust: string;
  waist: string;
  hip: string;
  height: string;
}

export interface AddressData {
  line: string;
  city: string;
  postal: string;
  lat?: number | null;
  lng?: number | null;
}

export function hasCoords(addr?: AddressData | null): addr is AddressData & { lat: number; lng: number } {
  return Boolean(addr && typeof addr.lat === "number" && typeof addr.lng === "number" && Number.isFinite(addr.lat) && Number.isFinite(addr.lng));
}

export function googleMapsNavUrl(addr?: AddressData | null): string {
  if (hasCoords(addr)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${addr.lat},${addr.lng}`;
  }
  const text = [addr?.city, addr?.line].filter(Boolean).join(" ").trim();
  return text ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}` : "";
}

export function googleMapsViewUrl(addr?: AddressData | null): string {
  if (hasCoords(addr)) {
    return `https://www.google.com/maps/search/?api=1&query=${addr.lat},${addr.lng}`;
  }
  return googleMapsNavUrl(addr);
}

export function neshanNavUrl(addr?: AddressData | null): string {
  if (hasCoords(addr)) {
    return `https://nshn.ir/?lat=${addr.lat}&lng=${addr.lng}`;
  }
  return "";
}

export interface BagLine {
  id: string;
  size: string;
  colour: string;
  qty: number;
}

export interface UserDTO {
  id: number;
  phone: string;
  email: string;
  role: "customer" | "admin";
  name: string;
  avatar: string;
  fit: FitMeasurements;
  address: AddressData;
  wishlist: string[];
  bag: BagLine[];
  is_active: boolean;
  created_at: number;
  last_login_at: number;
  order_count?: number;
  total_spent?: number;
}

export type OrderStatus = "new" | "confirmed" | "shipped" | "delivered" | "cancelled";
export type PaymentMethod = "online" | "cod";
export type PaymentStatus = "unpaid" | "pending" | "cod_pending" | "paid" | "failed";

export interface OrderItemDTO {
  id: string;
  name: TriText | string;
  unit?: string;
  img: string;
  size: string;
  colour: string;
  qty: number;
  price: number;
}

export interface OrderDTO {
  id: number;
  code: string;
  user_id?: number | null;
  placed: number;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  address: AddressData;
  delivery_slot?: string;
  items: OrderItemDTO[];
  subtotal: number;
  coupon_code?: string;
  discount?: number;
  shipping: number;
  total: number;
  note: string;
  admin_note: string;
  payment_method?: PaymentMethod;
  payment_status?: PaymentStatus;
  payment_gateway?: string;
  payment_authority?: string;
  payment_ref_id?: string;
  payment_card_pan?: string;
  paid_at?: number | null;
  idempotency_key?: string;
}

export interface StoreBranch {
  id: string;
  city: TriText;
  name: TriText;
  address: TriText;
  phone?: string;
  tel?: string;
  hours?: string[];
  postal?: string;
}

export interface StoreSettingsDTO {
  brand_name: string;
  brand_sub: string;
  brand_full: string;
  brand_tagline: TriText;
  order_prefix: string;
  currency_label: TriText;
  logo_url: string;
  accent_primary: string;
  accent_secondary: string;
  store_open: boolean;
  delivery_days: number;
  shipping_cost: number;
  free_shipping_threshold: number;
  instagram: string;
  instagram_url: string;
  email: string;
  stores: StoreBranch[];
  announcement_enabled: boolean;
  announcement_text: TriText;
  auto_approve_reviews: boolean;
  enable_stories: boolean;
  enable_reviews: boolean;
  enable_coupons: boolean;
  enable_cod: boolean;
  enable_delivery_slot: boolean;
  free_shipping_every_n_orders: number;
  schedule_enabled: boolean;
  open_time: string;
  close_time: string;
  is_open_now?: boolean;
  closed_reason?: string;
  tehran_time?: string;
}

export interface ShippingStatusDTO {
  every_n: number;
  prior_orders: number;
  cycle_progress: number;
  remaining_for_free: number;
  free_shipping_eligible: boolean;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface CatalogResponse {
  settings: StoreSettingsDTO;
  collections: CollectionDTO[];
  categories: CategoryDTO[];
  products: ProductDTO[];
  stories?: StoryDTO[];
  banners?: BannerDTO[];
}

export type TicketStatus = "open" | "answered" | "pending" | "closed";
export type TicketPriority = "low" | "normal" | "high";
export type TicketCategory = "order" | "sizing" | "payment" | "return" | "other";

export interface TicketMessageDTO {
  id: number;
  ticket_id: number;
  sender_id?: number | null;
  sender_role: "customer" | "admin";
  sender_name: string;
  body: string;
  created_at: number;
}

export interface TicketDTO {
  id: number;
  code: string;
  user_id: number;
  customer_name: string;
  customer_phone: string;
  subject: string;
  category: TicketCategory;
  order_code: string;
  priority: TicketPriority;
  status: TicketStatus;
  created_at: number;
  updated_at: number;
  message_count?: number;
  messages?: TicketMessageDTO[];
}

export interface ChatMessageDTO {
  id: number;
  session_id: number;
  session_key: string;
  sender_role: "customer" | "admin" | "system";
  sender_name: string;
  body: string;
  created_at: number;
}

export interface ChatSessionDTO {
  id: number;
  session_key: string;
  user_id?: number | null;
  visitor_name: string;
  visitor_phone: string;
  status: "open" | "closed";
  unread_admin: number;
  unread_user: number;
  last_message: string;
  last_message_at: number;
  created_at: number;
  online?: boolean;
}

export const DELIVERY_SLOTS = [
  { id: "express", fa: "ارسال فوری (۳۰ تا ۴۵ دقیقه)", en: "Express (30–45 mins)", tr: "Hızlı (30–45 dk)" },
  { id: "today-evening", fa: "امروز · بازه ۱۸ تا ۲۱", en: "Today · 18:00 – 21:00", tr: "Bugün · 18:00 – 21:00" },
  { id: "tomorrow-morning", fa: "فردا · بازه ۹ تا ۱۲", en: "Tomorrow · 09:00 – 12:00", tr: "Yarın · 09:00 – 12:00" },
  { id: "tomorrow-afternoon", fa: "فردا · بازه ۱۴ تا ۱۷", en: "Tomorrow · 14:00 – 17:00", tr: "Yarın · 14:00 – 17:00" },
];

export const isOneSize = (s: string) => ["OS", "فری‌سایز", "One size", "Standart beden"].includes(s);

export const soldOutAll = (p: ProductDTO | null): boolean =>
  Boolean(p && ((p.stockQty !== undefined && p.stockQty <= 0) || (p.sizes.length > 0 && p.sizes.every((s) => p.soldout.includes(s)))));

export function discountPercent(price: number, comparePrice?: number): number {
  if (!comparePrice || comparePrice <= price || price <= 0) return 0;
  return Math.round(((comparePrice - price) / comparePrice) * 100);
}

export const DEFAULT_STORIES: StoryDTO[] = [];

export function imgUrl(base: string, width = 480): string {
  if (!base) return "";
  if (base.endsWith(".webp") || base.endsWith(".jpg") || base.endsWith(".png")) return base;
  const clean = base.startsWith("/") ? base : base.includes("/") ? `/${base}` : `/assets/img/${base}`;
  return `${clean}-${width}.webp`;
}

export const SUPERMARKET_UNITS = [
  { value: "عدد", label: "عدد" },
  { value: "کیلوگرم", label: "کیلوگرم" },
  { value: "گرم", label: "گرم" },
  { value: "لیتر", label: "لیتر" },
  { value: "میلی‌لیتر", label: "میلی‌لیتر" },
  { value: "بسته", label: "بسته" },
  { value: "بطری", label: "بطری" },
  { value: "قوطی", label: "قوطی" },
  { value: "شانه", label: "شانه" },
  { value: "جعبه", label: "جعبه" },
  { value: "بسته ۴ عددی", label: "بسته ۴ عددی" },
  { value: "بسته ۲۰ عددی", label: "بسته ۲۰ عددی" },
] as const;

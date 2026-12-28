import type {
  AddressData,
  BagLine,
  BannerDTO,
  BannerSlot,
  CatalogResponse,
  CategoryDTO,
  CollectionDTO,
  CouponDTO,
  FitMeasurements,
  OrderDTO,
  OrderStatus,
  Paginated,
  ProductDTO,
  ReviewDTO,
  ShippingStatusDTO,
  StoreSettingsDTO,
  ChatMessageDTO,
  ChatSessionDTO,
  StoryDTO,
  TicketCategory,
  TicketDTO,
  TicketMessageDTO,
  TicketPriority,
  TicketStatus,
  TriText,
  UserDTO,
} from "./types";

const ACCESS_KEY = "valiasr.jwt.access";
const REFRESH_KEY = "valiasr.jwt.refresh";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  try { return localStorage.getItem(ACCESS_KEY); } catch { return null; }
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  try { return localStorage.getItem(REFRESH_KEY); } catch { return null; }
}

export function setTokens(access: string | null, refresh: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (access) localStorage.setItem(ACCESS_KEY, access);
    else localStorage.removeItem(ACCESS_KEY);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
    else localStorage.removeItem(REFRESH_KEY);
  } catch {}
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  const rt = getRefreshToken();
  if (!rt) return false;
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch("/api/auth/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: rt }),
          cache: "no-store",
        });
        if (!res.ok) {
          setTokens(null, null);
          return false;
        }
        const data = (await res.json()) as { access_token: string; refresh_token: string };
        setTokens(data.access_token, data.refresh_token);
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function req<T>(url: string, init: RequestInit = {}, auth = false): Promise<T> {
  const makeFetch = () => {
    const headers = new Headers(init.headers);
    if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (auth) {
      const tok = getAccessToken();
      if (tok) headers.set("Authorization", `Bearer ${tok}`);
    }
    return fetch(url, { ...init, headers, cache: "no-store" });
  };

  let res = await makeFetch();
  if (res.status === 401 && auth && getRefreshToken()) {
    const ok = await tryRefresh();
    if (ok) res = await makeFetch();
  }

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const d = (await res.json()) as { detail?: string };
      if (d.detail) msg = d.detail;
    } catch {}
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: UserDTO;
}

// Public Catalog, Paginated Products, Reviews, Coupons, Newsletter
export const fetchCatalogApi = () => req<CatalogResponse>("/api/catalog");

export const fetchProductsPageApi = (params: {
  page?: number;
  limit?: number;
  cat?: string;
  col?: string;
  size?: string;
  q?: string;
  sort?: string;
  min_price?: number;
  max_price?: number;
  in_stock?: boolean;
  amazing?: boolean;
}) => {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.cat && params.cat !== "all") qs.set("cat", params.cat);
  if (params.col) qs.set("col", params.col);
  if (params.size) qs.set("size", params.size);
  if (params.q) qs.set("q", params.q);
  if (params.sort) qs.set("sort", params.sort);
  if (params.min_price !== undefined) qs.set("min_price", String(params.min_price));
  if (params.max_price !== undefined) qs.set("max_price", String(params.max_price));
  if (params.in_stock) qs.set("in_stock", "true");
  if (params.amazing) qs.set("amazing", "true");
  return req<Paginated<ProductDTO>>(`/api/products?${qs.toString()}`);
};

export interface ProductReviewsPage extends Paginated<ReviewDTO> {
  avg_rating: number;
  distribution: Record<string, number>;
}

export const fetchProductReviewsApi = (pid: string, page = 1, limit = 6) =>
  req<ProductReviewsPage>(`/api/products/${encodeURIComponent(pid)}/reviews?page=${page}&limit=${limit}`);

export const createReviewApi = (pid: string, payload: { rating: number; title: string; body: string }) =>
  req<ReviewDTO>(`/api/products/${encodeURIComponent(pid)}/reviews`, {
    method: "POST",
    body: JSON.stringify(payload),
  }, true);

export const deleteReviewApi = (pid: string, rid: number) =>
  req<{ ok: boolean }>(`/api/products/${encodeURIComponent(pid)}/reviews/${rid}`, { method: "DELETE" }, true);

export interface CouponValidateResp {
  valid: boolean;
  code: string;
  kind: "percent" | "fixed";
  value: number;
  discount: number;
  final_subtotal: number;
}

export const validateCouponApi = (code: string, subtotal: number) =>
  req<CouponValidateResp>("/api/coupons/validate", {
    method: "POST",
    body: JSON.stringify({ code, subtotal }),
  });

export const subscribeNewsletterApi = (contact: string) =>
  req<{ ok: boolean }>("/api/newsletter", { method: "POST", body: JSON.stringify({ contact }) });

export const recordHitApi = (k: string, d = "") =>
  req<{ ok: boolean }>("/api/hits", { method: "POST", body: JSON.stringify({ k, d }) }).catch(() => {});

// User + Admin Auth (JWT)
export interface RegisterOtpResp {
  ok: boolean;
  phone: string;
  expires_in_minutes: number;
  resend_after_seconds: number;
  sms_sent: boolean;
  dev_code?: string;
}

export const requestRegisterOtpApi = (payload: {
  name: string;
  phone: string;
  email?: string;
  password: string;
}) => req<RegisterOtpResp>("/api/auth/register/request-otp", { method: "POST", body: JSON.stringify(payload) });

export const registerApi = (payload: {
  name: string;
  phone: string;
  email?: string;
  password: string;
  otp_code?: string;
}) => req<AuthResponse>("/api/auth/register", { method: "POST", body: JSON.stringify(payload) });

export const loginApi = (identifier: string, password: string) =>
  req<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify({ identifier, password }) });

export const forgotPasswordApi = (identifier: string) =>
  req<{ ok: boolean; expires_in_minutes: number; dev_code?: string }>("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ identifier }),
  });

export const resetPasswordApi = (identifier: string, code: string, new_password: string) =>
  req<AuthResponse>("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ identifier, code, new_password }),
  });

export const fetchMeApi = () => req<UserDTO>("/api/auth/me", {}, true);

export const patchMeApi = (payload: {
  name?: string;
  email?: string;
  fit?: FitMeasurements;
  address?: AddressData;
  wishlist?: string[];
  bag?: BagLine[];
}) => req<UserDTO>("/api/auth/me", { method: "PATCH", body: JSON.stringify(payload) }, true);

export const uploadAvatarApi = (file: File) => {
  const fd = new FormData();
  fd.append("file", file);
  return req<UserDTO>("/api/auth/avatar", { method: "POST", body: fd }, true);
};

export const deleteAvatarApi = () => req<UserDTO>("/api/auth/avatar", { method: "DELETE" }, true);

export const changePasswordApi = (current_password: string, new_password: string) =>
  req<{ ok: boolean }>(
    "/api/auth/password",
    { method: "POST", body: JSON.stringify({ current_password, new_password }) },
    true
  );

// Orders
export interface MyOrdersPage extends Paginated<OrderDTO> {
  counts: { all: number; active: number; delivered: number; cancelled: number };
}

export interface CodOrderResp {
  ok: boolean;
  idempotent_replay?: boolean;
  order: OrderDTO;
  user?: UserDTO | null;
}

export const createCodOrderApi = (
  payload: {
    customer_name: string;
    customer_phone: string;
    customer_email: string;
    address: AddressData;
    delivery_slot: string;
    note: string;
    coupon_code?: string;
    payment_method: "cod";
    items: BagLine[];
  },
  idempotencyKey: string
) =>
  req<CodOrderResp>(
    "/api/orders/cod",
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(payload),
    },
    Boolean(getAccessToken())
  );

export const fetchMyOrdersApi = (page = 1, limit = 8, status = "all") =>
  req<MyOrdersPage>(`/api/orders/mine?page=${page}&limit=${limit}&status=${encodeURIComponent(status)}`, {}, true);

export const fetchShippingStatusApi = (phone = "") =>
  req<ShippingStatusDTO>(`/api/orders/shipping-status?phone=${encodeURIComponent(phone)}`, {}, Boolean(getAccessToken()));

export const trackOrderApi = (code: string, phone: string) =>
  req<OrderDTO>(`/api/orders/track?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`);

// ZarinPal Payment Gateway
export interface ZarinpalInitiateResp {
  session: string;
  authority: string;
  payment_url: string;
  mode: string;
  amount: number;
}

export interface ZarinpalRequestResp {
  order_code: string;
  authority: string;
  payment_url: string;
  mode: string;
  amount: number;
}

export interface ZarinpalVerifyResp {
  ok: boolean;
  already_paid?: boolean;
  idempotent_replay?: boolean;
  reason?: string;
  detail?: string;
  ref_id?: string;
  card_pan?: string;
  order?: OrderDTO | null;
  user?: UserDTO | null;
}

export const zarinpalInitiateApi = (
  payload: {
    customer_name: string;
    customer_phone: string;
    customer_email: string;
    address: AddressData;
    delivery_slot: string;
    note: string;
    coupon_code?: string;
    payment_method: "online";
    items: BagLine[];
    callback_base_url?: string;
  },
  idempotencyKey: string
) =>
  req<ZarinpalInitiateResp & { idempotent_replay?: boolean }>(
    "/api/payments/zarinpal/initiate",
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(payload),
    },
    Boolean(getAccessToken())
  );

export const zarinpalRequestApi = (order_code: string, callback_base_url?: string) =>
  req<ZarinpalRequestResp>("/api/payments/zarinpal/request", {
    method: "POST",
    body: JSON.stringify({ order_code, callback_base_url }),
  });

export const zarinpalVerifyApi = (payload: {
  session?: string;
  order_code?: string;
  authority: string;
  status: string;
}) =>
  req<ZarinpalVerifyResp>("/api/payments/zarinpal/verify", {
    method: "POST",
    body: JSON.stringify(payload),
  });

// Admin APIs
export interface RevenuePointDTO {
  day: string;
  label: string;
  revenue: number;
  orders: number;
  online: number;
  cod: number;
}

export interface TopProductSaleDTO {
  id: string;
  name: TriText | string;
  img: string;
  unit: string;
  stock_qty: number;
  units_sold: number;
  revenue: number;
}

export interface CategorySaleDTO {
  id: string;
  name: TriText;
  units: number;
  revenue: number;
  share: number;
}

export interface LowStockItemDTO {
  id: string;
  name: TriText;
  unit: string;
  img: string;
  stock_qty: number;
  price: number;
}

export interface AdminDashboardDTO {
  days?: number;
  revenue: number;
  revenue_today?: number;
  revenue_period?: number;
  revenue_prev_period?: number;
  revenue_growth?: number;
  avg_order_value?: number;
  orders_total: number;
  orders_today?: number;
  orders_active: number;
  users_total: number;
  products_total: number;
  products_visible: number;
  low_stock_count?: number;
  low_stock_items?: LowStockItemDTO[];
  banners_total?: number;
  stories_total?: number;
  stories_visible?: number;
  reviews_total?: number;
  reviews_pending?: number;
  coupons_active?: number;
  subscribers_total?: number;
  tickets_open?: number;
  chat_unread?: number;
  traffic_hits: number;
  store_open: boolean;
  revenue_series?: RevenuePointDTO[];
  payment_breakdown?: {
    online_count: number;
    online_revenue: number;
    cod_count: number;
    cod_revenue: number;
  };
  status_breakdown?: {
    new: number;
    confirmed: number;
    shipped: number;
    delivered: number;
    cancelled: number;
  };
  top_products?: TopProductSaleDTO[];
  category_sales?: CategorySaleDTO[];
  recent_orders: OrderDTO[];
}

export const adminDashboardApi = (days = 14) =>
  req<AdminDashboardDTO>(`/api/admin/dashboard?days=${days}`, {}, true);

export const adminProductsApi = (page = 1, limit = 12, cat = "all", q = "") => {
  const qs = new URLSearchParams({ page: String(page), limit: String(limit), cat, q });
  return req<Paginated<ProductDTO>>(`/api/admin/products?${qs.toString()}`, {}, true);
};
export const adminUpsertProductApi = (payload: Partial<ProductDTO>) =>
  req<ProductDTO>("/api/admin/products", { method: "POST", body: JSON.stringify(payload) }, true);
export const adminToggleProductApi = (pid: string) =>
  req<ProductDTO>(`/api/admin/products/${encodeURIComponent(pid)}/visible`, { method: "PATCH" }, true);
export const adminDeleteProductApi = (pid: string) =>
  req<{ ok: boolean }>(`/api/admin/products/${encodeURIComponent(pid)}`, { method: "DELETE" }, true);
export const adminResetProductsApi = () =>
  req<{ ok: boolean }>("/api/admin/products/reset", { method: "POST" }, true);

export const adminUpsertCategoryApi = (payload: { id?: string; name: TriText; img?: string; sortOrder?: number }) =>
  req<CategoryDTO>("/api/admin/categories", { method: "POST", body: JSON.stringify(payload) }, true);

export const adminUploadCategoryPhotoApi = (file: File) => {
  const fd = new FormData();
  fd.append("file", file);
  return req<{ url: string }>("/api/admin/upload-category", { method: "POST", body: fd }, true);
};
export const adminDeleteCategoryApi = (cid: string) =>
  req<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(cid)}`, { method: "DELETE" }, true);

export const adminUpsertCollectionApi = (payload: Partial<CollectionDTO>) =>
  req<CollectionDTO>("/api/admin/collections", { method: "POST", body: JSON.stringify(payload) }, true);
export const adminDeleteCollectionApi = (cid: string) =>
  req<{ ok: boolean }>(`/api/admin/collections/${encodeURIComponent(cid)}`, { method: "DELETE" }, true);

export const adminUploadPhotoApi = (file: File) => {
  const fd = new FormData();
  fd.append("file", file);
  return req<{ base: string; preview: string; full: string }>("/api/admin/upload", { method: "POST", body: fd }, true);
};

export const adminUploadBrandLogoApi = (file: File) => {
  const fd = new FormData();
  fd.append("file", file);
  return req<{ url: string }>("/api/admin/upload-brand", { method: "POST", body: fd }, true);
};

// Admin Stories
export const adminStoriesApi = () => req<StoryDTO[]>("/api/admin/stories", {}, true);
export const adminUpsertStoryApi = (payload: Partial<StoryDTO>) =>
  req<StoryDTO>("/api/admin/stories", { method: "POST", body: JSON.stringify(payload) }, true);
export const adminToggleStoryApi = (sid: string) =>
  req<StoryDTO>(`/api/admin/stories/${encodeURIComponent(sid)}/visible`, { method: "PATCH" }, true);
export const adminDeleteStoryApi = (sid: string) =>
  req<{ ok: boolean }>(`/api/admin/stories/${encodeURIComponent(sid)}`, { method: "DELETE" }, true);
export const adminResetStoriesApi = () =>
  req<{ ok: boolean }>("/api/admin/stories/reset", { method: "POST" }, true);
export const adminUploadStoryPhotoApi = (file: File) => {
  const fd = new FormData();
  fd.append("file", file);
  return req<{ base: string; preview: string; full: string }>("/api/admin/upload-story", { method: "POST", body: fd }, true);
};

// Admin Reviews
export interface AdminReviewsPage extends Paginated<ReviewDTO> {
  pending_count: number;
}
export const adminReviewsApi = (page = 1, limit = 12, status = "all") =>
  req<AdminReviewsPage>(`/api/admin/reviews?page=${page}&limit=${limit}&status=${encodeURIComponent(status)}`, {}, true);
export const adminUpdateReviewApi = (rid: number, patch: { approved?: boolean; admin_reply?: string }) =>
  req<ReviewDTO>(`/api/admin/reviews/${rid}`, { method: "PATCH", body: JSON.stringify(patch) }, true);
export const adminDeleteReviewApi = (rid: number) =>
  req<{ ok: boolean }>(`/api/admin/reviews/${rid}`, { method: "DELETE" }, true);

// Admin Coupons
export const adminCouponsApi = () => req<CouponDTO[]>("/api/admin/coupons", {}, true);
export const adminUpsertCouponApi = (payload: Partial<CouponDTO>) =>
  req<CouponDTO>("/api/admin/coupons", { method: "POST", body: JSON.stringify(payload) }, true);
export const adminToggleCouponApi = (cid: number) =>
  req<CouponDTO>(`/api/admin/coupons/${cid}/toggle`, { method: "PATCH" }, true);
export const adminDeleteCouponApi = (cid: number) =>
  req<{ ok: boolean }>(`/api/admin/coupons/${cid}`, { method: "DELETE" }, true);

// Admin Orders (Paginated + CSV Export)
export interface AdminOrdersPage extends Paginated<OrderDTO> {
  counts: { new: number; confirmed: number; shipped: number; delivered: number; cancelled: number };
}
export const adminOrdersApi = (page = 1, limit = 10, status = "active", q = "") => {
  const qs = new URLSearchParams({ page: String(page), limit: String(limit), status, q });
  return req<AdminOrdersPage>(`/api/admin/orders?${qs.toString()}`, {}, true);
};
export const adminUpdateOrderApi = (id: number, status: OrderStatus, admin_note?: string, payment_status?: string) =>
  req<OrderDTO>(`/api/admin/orders/${id}`, { method: "PATCH", body: JSON.stringify({ status, admin_note, payment_status }) }, true);

export async function adminExportOrdersCsv(): Promise<void> {
  const tok = getAccessToken();
  const res = await fetch("/api/admin/orders/export", {
    headers: tok ? { Authorization: `Bearer ${tok}` } : {},
  });
  if (!res.ok) throw new Error("Export failed");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "orders.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// Admin Users (Paginated)
export interface AdminUsersPage extends Paginated<UserDTO> {
  stats: { total: number; customers: number; admins: number };
}
export const adminUsersApi = (page = 1, limit = 15, q = "") => {
  const qs = new URLSearchParams({ page: String(page), limit: String(limit), q });
  return req<AdminUsersPage>(`/api/admin/users?${qs.toString()}`, {}, true);
};
export const adminUpdateUserApi = (
  id: number,
  patch: { role?: "customer" | "admin"; is_active?: boolean; name?: string }
) => req<UserDTO>(`/api/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(patch) }, true);

export interface AdminTrafficDTO {
  total_hits: number;
  today_hits: number;
  last_7_hits: number;
  avg_daily: number;
  peak_day: { day: string; hits: number };
  days: { day: string; hits: number }[];
  routes: { route: string; hits: number; share: number }[];
  devices: { device: string; hits: number; share: number }[];
}
export const adminTrafficApi = () => req<AdminTrafficDTO>("/api/admin/traffic", {}, true);

export const adminSaveSettingsApi = (settings: StoreSettingsDTO) =>
  req<StoreSettingsDTO>("/api/admin/settings", { method: "PUT", body: JSON.stringify(settings) }, true);


// ---------------- WEBSOCKET BASE URL ----------------
export function getWsBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_WS_URL;
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/+$/, "");
  if (typeof window === "undefined") return "ws://127.0.0.1:8000";
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  // In local Next.js dev (port 3000), connect WS directly to FastAPI on port 8000
  if (window.location.port === "3000") {
    return `${proto}//${window.location.hostname}:8000`;
  }
  return `${proto}//${window.location.host}`;
}

// ---------------- SUPPORT TICKETS ----------------
export interface MyTicketsPage extends Paginated<TicketDTO> {
  counts: { all: number; open: number; answered: number; closed: number };
}

export interface AdminTicketsPage extends Paginated<TicketDTO> {
  counts: { all: number; open: number; pending: number; answered: number; closed: number };
}

export const fetchMyTicketsApi = (page = 1, limit = 10, status = "all") =>
  req<MyTicketsPage>(`/api/tickets?page=${page}&limit=${limit}&status=${encodeURIComponent(status)}`, {}, true);

export const createTicketApi = (payload: {
  subject: string;
  category: TicketCategory;
  order_code?: string;
  priority: TicketPriority;
  message: string;
}) => req<TicketDTO>("/api/tickets", { method: "POST", body: JSON.stringify(payload) }, true);

export const fetchMyTicketApi = (id: number) => req<TicketDTO>(`/api/tickets/${id}`, {}, true);

export const replyMyTicketApi = (id: number, body: string) =>
  req<TicketMessageDTO>(`/api/tickets/${id}/messages`, { method: "POST", body: JSON.stringify({ body }) }, true);

export const closeMyTicketApi = (id: number) =>
  req<TicketDTO>(`/api/tickets/${id}/close`, { method: "PATCH" }, true);

export const adminTicketsApi = (page = 1, limit = 12, status = "all", q = "") => {
  const qs = new URLSearchParams({ page: String(page), limit: String(limit), status, q });
  return req<AdminTicketsPage>(`/api/admin/tickets?${qs.toString()}`, {}, true);
};

export const adminGetTicketApi = (id: number) => req<TicketDTO>(`/api/admin/tickets/${id}`, {}, true);

export const adminReplyTicketApi = (id: number, body: string) =>
  req<TicketMessageDTO>(`/api/admin/tickets/${id}/messages`, { method: "POST", body: JSON.stringify({ body }) }, true);

export const adminPatchTicketApi = (id: number, patch: { status?: TicketStatus; priority?: TicketPriority }) =>
  req<TicketDTO>(`/api/admin/tickets/${id}`, { method: "PATCH", body: JSON.stringify(patch) }, true);

// ---------------- LIVE SUPPORT CHAT ----------------
export const fetchCustomerChatApi = (sessionKey: string) =>
  req<{ session: ChatSessionDTO | null; messages: ChatMessageDTO[] }>(
    `/api/chat/session/${encodeURIComponent(sessionKey)}`
  );

export const adminChatSessionsApi = (q = "") =>
  req<{ items: ChatSessionDTO[]; total_unread: number }>(
    `/api/admin/chat/sessions?q=${encodeURIComponent(q)}`,
    {},
    true
  );

export const adminChatMessagesApi = (sessionKey: string) =>
  req<{ session: ChatSessionDTO; messages: ChatMessageDTO[] }>(
    `/api/admin/chat/sessions/${encodeURIComponent(sessionKey)}/messages`,
    {},
    true
  );

export const adminSendChatHttpApi = (sessionKey: string, body: string) =>
  req<ChatMessageDTO>(
    `/api/admin/chat/sessions/${encodeURIComponent(sessionKey)}/messages`,
    { method: "POST", body: JSON.stringify({ body }) },
    true
  );

export const adminPatchChatSessionApi = (sessionKey: string, patch: { status?: "open" | "closed" }) =>
  req<ChatSessionDTO>(
    `/api/admin/chat/sessions/${encodeURIComponent(sessionKey)}`,
    { method: "PATCH", body: JSON.stringify(patch) },
    true
  );


// Admin Banners & Hero Slider
export const adminBannersApi = () => req<BannerDTO[]>("/api/admin/banners", {}, true);
export const adminUpsertBannerApi = (payload: Partial<BannerDTO>) =>
  req<BannerDTO>("/api/admin/banners", { method: "POST", body: JSON.stringify(payload) }, true);
export const adminToggleBannerApi = (bid: number) =>
  req<BannerDTO>(`/api/admin/banners/${bid}/visible`, { method: "PATCH" }, true);
export const adminDeleteBannerApi = (bid: number) =>
  req<{ ok: boolean }>(`/api/admin/banners/${bid}`, { method: "DELETE" }, true);
export const adminResetBannersApi = () =>
  req<{ ok: boolean }>("/api/admin/banners/reset", { method: "POST" }, true);
export const adminUploadBannerPhotoApi = (file: File, slot: BannerSlot = "hero") => {
  const fd = new FormData();
  fd.append("file", file);
  return req<{ url: string }>(`/api/admin/upload-banner?slot=${encodeURIComponent(slot)}`, { method: "POST", body: fd }, true);
};


// ---------------- SYSTEM HEALTH & REDIS CACHE ----------------
export interface AdminSystemStatusDTO {
  database: {
    ok: boolean;
    engine: string;
    version?: string;
    pool_size?: number;
    error?: string;
  };
  redis: {
    enabled: boolean;
    connected: boolean;
    redis_version?: string;
    memory_human?: string;
    hits?: number;
    misses?: number;
    hit_rate?: number;
    invalidations?: number;
    keys_count?: number;
    prefix?: string;
    reason?: string;
  };
  sms?: {
    enabled: boolean;
    provider: string;
    otp_configured: boolean;
    simple_configured: boolean;
    sender: string;
    require_register_otp: boolean;
    notify_order_created: boolean;
    notify_order_status: boolean;
  };
}

export const adminSystemStatusApi = () =>
  req<AdminSystemStatusDTO>("/api/admin/system/status", {}, true);

export const adminFlushCacheApi = () =>
  req<{ ok: boolean; deleted_keys: number; stats: AdminSystemStatusDTO["redis"] }>(
    "/api/admin/cache/flush",
    { method: "POST" },
    true
  );

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  fetchCatalogApi,
  fetchMeApi,
  fetchMyOrdersApi,
  getAccessToken,
  patchMeApi,
  setTokens,
  type AuthResponse,
} from "@/lib/api";
import { LANGS, readLang, writeLang, type Lang } from "@/lib/i18n";
import {
  DEFAULT_STORIES,
  type AddressData,
  type BagLine,
  type BannerDTO,
  type CategoryDTO,
  type CollectionDTO,
  type FitMeasurements,
  type OrderDTO,
  type ProductDTO,
  type StoreSettingsDTO,
  type StoryDTO,
  type UserDTO,
} from "@/lib/types";

export type ThemeMode = "auto" | "light" | "dark";

export interface SheetPayload {
  label?: string;
  content: ReactNode;
}

const LOCAL_KEY = "valiasr.guest.v1";
const THEME_KEY = "valiasr.theme";

interface GuestBlob {
  bag: BagLine[];
  wish: string[];
  fit: FitMeasurements;
  address: AddressData;
  orders: OrderDTO[];
}

const EMPTY_FIT: FitMeasurements = { bust: "", waist: "", hip: "", height: "" };
const EMPTY_ADDRESS: AddressData = { line: "", city: "تهران", postal: "" };

const EMPTY_GUEST: GuestBlob = {
  bag: [],
  wish: [],
  fit: EMPTY_FIT,
  address: EMPTY_ADDRESS,
  orders: [],
};

function normalizeUser(u: UserDTO): UserDTO {
  return {
    ...u,
    avatar: u.avatar || "",
    bag: Array.isArray(u.bag) ? u.bag : [],
    wishlist: Array.isArray(u.wishlist) ? u.wishlist : [],
    fit: { ...EMPTY_FIT, ...(u.fit || {}) },
    address: { ...EMPTY_ADDRESS, ...(u.address || {}) },
  };
}

function normalizeProduct(p: ProductDTO): ProductDTO {
  return {
    ...p,
    brand: p.brand || "",
    unit: p.unit || "۱ عدد",
    comparePrice: Number(p.comparePrice || 0),
    stockQty: p.stockQty !== undefined ? Number(p.stockQty) : 50,
    isAmazing: Boolean(p.isAmazing),
    avgRating: Number(p.avgRating || 0),
    reviewCount: Number(p.reviewCount || 0),
    images: Array.isArray(p.images) ? p.images : [],
    sizes: Array.isArray(p.sizes) && p.sizes.length ? p.sizes : [p.unit || "OS"],
    soldout: Array.isArray(p.soldout) ? p.soldout : [],
    colours: Array.isArray(p.colours) ? p.colours : [],
  };
}

function normalizeStory(s: StoryDTO): StoryDTO {
  return { ...s, items: Array.isArray(s.items) ? s.items : [] };
}

function readGuest(): GuestBlob {
  if (typeof window === "undefined") return EMPTY_GUEST;
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return EMPTY_GUEST;
    const p = JSON.parse(raw) as Partial<GuestBlob>;
    return {
      bag: Array.isArray(p.bag) ? p.bag : [],
      wish: Array.isArray(p.wish) ? p.wish : [],
      fit: { ...EMPTY_FIT, ...(p.fit || {}) },
      address: { ...EMPTY_ADDRESS, ...(p.address || {}) },
      orders: Array.isArray(p.orders) ? p.orders : [],
    };
  } catch {
    return EMPTY_GUEST;
  }
}

function writeGuest(blob: GuestBlob): void {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(blob)); } catch {}
}

export const DEFAULT_SETTINGS: StoreSettingsDTO = {
  brand_name: "سوپرمارکت ولیعصر",
  brand_sub: "VALIASR SUPERMARKET",
  brand_full: "سوپرمارکت ولیعصر",
  brand_tagline: {
    fa: "تازه‌ترین اقلام روزانه با ارسال فوری زیر ۴۵ دقیقه در محدوده ولیعصر",
    en: "Fresh daily groceries delivered in under 45 minutes across Valiasr",
    tr: "Valiasr bölgesinde 45 dakikada taze market teslimatı",
  },
  order_prefix: "VL-",
  currency_label: { fa: "تومان", en: "Toman", tr: "Toman" },
  logo_url: "/assets/brand/valiasr-logo.png",
  accent_primary: "#EA4C2B",
  accent_secondary: "#F59E0B",
  store_open: true,
  delivery_days: 1,
  shipping_cost: 25000,
  free_shipping_threshold: 300000,
  instagram: "valiasrsupermarket",
  instagram_url: "https://instagram.com/valiasrsupermarket",
  email: "support@valiasrmarket.ir",
  stores: [],
  announcement_enabled: true,
  announcement_text: {
    fa: "ارسال فوری زیر ۴۵ دقیقه · ارسال رایگان خریدهای بالای ۳۰۰ هزار تومان · کد تخفیف VALIASR10",
    en: "Express delivery under 45 mins · Free shipping over 300,000 Toman · Code: VALIASR10",
    tr: "45 dakikada hızlı teslimat · 300.000 Toman üzeri ücretsiz kargo · Kod: VALIASR10",
  },
  auto_approve_reviews: true,
  enable_stories: true,
  enable_reviews: true,
  enable_coupons: true,
  enable_cod: true,
  enable_delivery_slot: false,
  free_shipping_every_n_orders: 4,
  schedule_enabled: false,
  open_time: "08:00",
  close_time: "23:30",
  is_open_now: true,
  closed_reason: "",
  tehran_time: "",
};

interface TiffanyContextValue {
  hydrated: boolean;
  lang: Lang;
  dir: "rtl" | "ltr";
  setLang: (l: Lang) => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  settings: StoreSettingsDTO;
  collections: CollectionDTO[];
  categories: CategoryDTO[];
  products: ProductDTO[];
  stories: StoryDTO[];
  banners: BannerDTO[];
  getProduct: (id: string) => ProductDTO | null;
  getCollection: (id: string) => CollectionDTO | null;
  refreshCatalog: () => Promise<void>;
  user: UserDTO | null;
  authReady: boolean;
  setUserDirect: (u: UserDTO) => void;
  applyAuth: (res: AuthResponse) => Promise<void>;
  logout: () => void;
  bag: BagLine[];
  bagCount: number;
  bagSubtotal: number;
  getProductQty: (id: string) => number;
  addToBag: (id: string, size?: string, colour?: string, qty?: number) => void;
  setBagQty: (id: string, size: string, colour: string, qty: number) => void;
  setProductQty: (p: ProductDTO, qty: number) => void;
  clearBag: () => void;
  wishlist: string[];
  isWished: (id: string) => boolean;
  toggleWish: (id: string) => boolean;
  fit: FitMeasurements;
  saveFit: (fit: FitMeasurements) => Promise<void>;
  address: AddressData;
  saveAddress: (addr: AddressData) => Promise<void>;
  orders: OrderDTO[];
  recordOrder: (o: OrderDTO) => void;
  refreshOrders: () => Promise<void>;
  toastMsg: string | null;
  toast: (msg: string) => void;
  sheet: SheetPayload | null;
  openSheet: (payload: SheetPayload) => void;
  closeSheet: () => void;
  looksIndex: number | null;
  openLooks: (index?: number) => void;
  closeLooks: () => void;
}

const TiffanyContext = createContext<TiffanyContextValue | null>(null);

export function TiffanyProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [lang, setLangState] = useState<Lang>("fa");
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [settings, setSettings] = useState<StoreSettingsDTO>(DEFAULT_SETTINGS);
  const [collections, setCollections] = useState<CollectionDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [stories, setStories] = useState<StoryDTO[]>(DEFAULT_STORIES);
  const [banners, setBanners] = useState<BannerDTO[]>([]);

  const [user, setUser] = useState<UserDTO | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [guest, setGuest] = useState<GuestBlob>(EMPTY_GUEST);
  const [serverOrders, setServerOrders] = useState<OrderDTO[]>([]);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetPayload | null>(null);
  const [looksIndex, setLooksIndex] = useState<number | null>(null);
  const bagClearedRef = useRef(false);

  const refreshCatalog = useCallback(async () => {
    try {
      const data = await fetchCatalogApi();
      if (data?.settings) {
        const merged: StoreSettingsDTO = {
          ...DEFAULT_SETTINGS,
          ...data.settings,
          brand_tagline: { ...DEFAULT_SETTINGS.brand_tagline, ...(data.settings.brand_tagline || {}) },
          currency_label: { ...DEFAULT_SETTINGS.currency_label, ...(data.settings.currency_label || {}) },
          announcement_text: { ...DEFAULT_SETTINGS.announcement_text, ...(data.settings.announcement_text || {}) },
          stores: Array.isArray(data.settings.stores) ? data.settings.stores : [],
        };
        setSettings(merged);
      }
      if (Array.isArray(data?.collections)) setCollections(data.collections);
      if (Array.isArray(data?.categories)) setCategories(data.categories);
      if (Array.isArray(data?.products)) setProducts(data.products.map(normalizeProduct));
      if (Array.isArray(data?.stories)) setStories(data.stories.map(normalizeStory));
      if (Array.isArray(data?.banners)) setBanners(data.banners);
    } catch {}
  }, []);

  const refreshOrders = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const page = await fetchMyOrdersApi(1, 20, "all");
      if (Array.isArray(page?.items)) setServerOrders(page.items);
    } catch {}
  }, []);

  useEffect(() => {
    const initialLang = readLang();
    setLangState(initialLang);
    document.documentElement.lang = initialLang;
    document.documentElement.dir = LANGS[initialLang].dir;

    try {
      const t = localStorage.getItem(THEME_KEY) as ThemeMode | null;
      if (t === "light" || t === "dark" || t === "auto") {
        setThemeState(t);
        document.documentElement.dataset.theme = t;
      } else {
        document.documentElement.dataset.theme = "light";
      }
    } catch {}

    setGuest(readGuest());
    setHydrated(true);
    refreshCatalog();

    if (getAccessToken()) {
      fetchMeApi()
        .then((u) => {
          if (!u || typeof u.id !== "number") throw new Error("Invalid user payload");
          const norm = normalizeUser(u);
          if (bagClearedRef.current) norm.bag = [];
          setUser(norm);
          return fetchMyOrdersApi(1, 20, "all")
            .then((page) => {
              if (Array.isArray(page?.items)) setServerOrders(page.items);
            })
            .catch(() => {});
        })
        .catch(() => {
          setTokens(null, null);
          setUser(null);
        })
        .finally(() => setAuthReady(true));
    } else {
      setAuthReady(true);
    }
  }, [refreshCatalog]);

  const setLang = useCallback((next: Lang) => {
    writeLang(next);
    setLangState(next);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch {}
  }, []);

  const toast = useCallback((msg: string) => setToastMsg(msg), []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const setUserDirect = useCallback((u: UserDTO) => setUser(normalizeUser(u)), []);

  const applyAuth = useCallback(async (res: AuthResponse) => {
    setTokens(res.access_token, res.refresh_token);
    const local = readGuest();
    let finalUser = normalizeUser(res.user);
    if (local.bag.length || local.wish.length) {
      const mergedWish = Array.from(new Set([...local.wish, ...finalUser.wishlist]));
      const mergedBag = [...finalUser.bag];
      for (const gl of local.bag) {
        const hit = mergedBag.find((l) => l.id === gl.id && l.size === gl.size);
        if (hit) hit.qty = Math.min(99, hit.qty + gl.qty);
        else mergedBag.unshift(gl);
      }
      try {
        finalUser = normalizeUser(await patchMeApi({ bag: mergedBag, wishlist: mergedWish }));
        const cleared = { ...local, bag: [], wish: [] };
        writeGuest(cleared);
        setGuest(cleared);
      } catch {}
    }
    setUser(finalUser);
    try {
      const page = await fetchMyOrdersApi(1, 20, "all");
      if (Array.isArray(page?.items)) setServerOrders(page.items);
    } catch {}
  }, []);

  const logout = useCallback(() => {
    setTokens(null, null);
    setUser(null);
    setServerOrders([]);
  }, []);

  const bag = user ? user.bag : guest.bag;
  const wishlist = user ? user.wishlist : guest.wish;
  const fit = user ? user.fit : guest.fit;
  const address = user ? user.address : guest.address;
  const orders = user ? serverOrders : guest.orders;
  const bagCount = bag.reduce((n, l) => n + l.qty, 0);

  const getProduct = useCallback((id: string) => products.find((p) => p.id === id) || null, [products]);
  const getCollection = useCallback((id: string) => collections.find((c) => c.id === id) || null, [collections]);

  const bagSubtotal = useMemo(
    () =>
      bag.reduce((sum, l) => {
        const p = products.find((x) => x.id === l.id);
        return sum + (p ? p.price * l.qty : 0);
      }, 0),
    [bag, products]
  );

  const getProductQty = useCallback(
    (id: string) => bag.filter((l) => l.id === id).reduce((n, l) => n + l.qty, 0),
    [bag]
  );

  const persistBag = useCallback(
    (nextBag: BagLine[]) => {
      if (user) {
        setUser((prev) => (prev ? { ...prev, bag: nextBag } : prev));
        patchMeApi({ bag: nextBag }).catch(() => {});
      } else {
        setGuest((prev) => {
          const next = { ...prev, bag: nextBag };
          writeGuest(next);
          return next;
        });
      }
    },
    [user]
  );

  const addToBag = useCallback(
    (id: string, size = "OS", colour = "#1D9A56", qty = 1) => {
      bagClearedRef.current = false;
      const next = bag.map((l) => ({ ...l }));
      const hit = next.find((l) => l.id === id && l.size === size);
      if (hit) hit.qty = Math.min(99, hit.qty + qty);
      else next.unshift({ id, size, colour, qty });
      persistBag(next);
    },
    [bag, persistBag]
  );

  const setBagQty = useCallback(
    (id: string, size: string, colour: string, qty: number) => {
      bagClearedRef.current = false;
      const next = bag
        .map((l) => (l.id === id && l.size === size && l.colour === colour ? { ...l, qty: Math.min(99, qty) } : l))
        .filter((l) => l.qty > 0);
      persistBag(next);
    },
    [bag, persistBag]
  );

  const setProductQty = useCallback(
    (p: ProductDTO, qty: number) => {
      bagClearedRef.current = false;
      const unitSize = p.sizes[0] || p.unit || "OS";
      const colour = p.colours[0]?.hex || "#1D9A56";
      const clamped = Math.min(p.stockQty && p.stockQty > 0 ? p.stockQty : 99, Math.max(0, qty));
      const existing = bag.find((l) => l.id === p.id);
      if (clamped <= 0) {
        persistBag(bag.filter((l) => l.id !== p.id));
      } else if (existing) {
        persistBag(bag.map((l) => (l.id === p.id ? { ...l, qty: clamped } : l)));
      } else {
        persistBag([{ id: p.id, size: unitSize, colour, qty: clamped }, ...bag]);
      }
    },
    [bag, persistBag]
  );

  const clearBag = useCallback(() => {
    bagClearedRef.current = true;
    setGuest((prev) => {
      const next = { ...prev, bag: [] };
      writeGuest(next);
      return next;
    });
    setUser((prev) => (prev ? { ...prev, bag: [] } : prev));
    if (getAccessToken()) {
      patchMeApi({ bag: [] }).catch(() => {});
    }
  }, []);

  const isWished = useCallback((id: string) => wishlist.includes(id), [wishlist]);

  const toggleWish = useCallback(
    (id: string): boolean => {
      const exists = wishlist.includes(id);
      const nextWish = exists ? wishlist.filter((x) => x !== id) : [id, ...wishlist];
      if (user) {
        setUser((prev) => (prev ? { ...prev, wishlist: nextWish } : prev));
        patchMeApi({ wishlist: nextWish }).catch(() => {});
      } else {
        setGuest((prev) => {
          const next = { ...prev, wish: nextWish };
          writeGuest(next);
          return next;
        });
      }
      return !exists;
    },
    [wishlist, user]
  );

  const saveFit = useCallback(
    async (nextFit: FitMeasurements) => {
      if (user) {
        const u = normalizeUser(await patchMeApi({ fit: nextFit }));
        setUser(u);
      } else {
        setGuest((prev) => {
          const next = { ...prev, fit: nextFit };
          writeGuest(next);
          return next;
        });
      }
    },
    [user]
  );

  const saveAddress = useCallback(
    async (nextAddr: AddressData) => {
      if (user) {
        const u = normalizeUser(await patchMeApi({ address: nextAddr }));
        setUser(u);
      } else {
        setGuest((prev) => {
          const next = { ...prev, address: nextAddr };
          writeGuest(next);
          return next;
        });
      }
    },
    [user]
  );

  const recordOrder = useCallback(
    (o: OrderDTO) => {
      if (user) {
        setServerOrders((prev) => [o, ...prev.filter((x) => x.code !== o.code)]);
      } else {
        setGuest((prev) => {
          const next = { ...prev, orders: [o, ...prev.orders.filter((x) => x.code !== o.code)] };
          writeGuest(next);
          return next;
        });
      }
    },
    [user]
  );

  const openSheet = useCallback((payload: SheetPayload) => setSheet(payload), []);
  const closeSheet = useCallback(() => setSheet(null), []);
  const openLooks = useCallback((idx = 0) => setLooksIndex(idx), []);
  const closeLooks = useCallback(() => setLooksIndex(null), []);

  const value = useMemo<TiffanyContextValue>(
    () => ({
      hydrated, lang, dir: LANGS[lang].dir, setLang, theme, setTheme,
      settings, collections, categories, products, stories, banners,
      getProduct, getCollection, refreshCatalog,
      user, authReady, setUserDirect, applyAuth, logout,
      bag, bagCount, bagSubtotal, getProductQty, addToBag, setBagQty, setProductQty, clearBag,
      wishlist, isWished, toggleWish,
      fit, saveFit, address, saveAddress,
      orders, recordOrder, refreshOrders,
      toastMsg, toast, sheet, openSheet, closeSheet,
      looksIndex, openLooks, closeLooks,
    }),
    [
      hydrated, lang, setLang, theme, setTheme, settings, collections, categories, products, stories, banners,
      getProduct, getCollection, refreshCatalog, user, authReady, setUserDirect, applyAuth, logout,
      bag, bagCount, bagSubtotal, getProductQty, addToBag, setBagQty, setProductQty, clearBag,
      wishlist, isWished, toggleWish, fit, saveFit, address, saveAddress,
      orders, recordOrder, refreshOrders, toastMsg, toast, sheet, openSheet, closeSheet,
      looksIndex, openLooks, closeLooks,
    ]
  );

  return <TiffanyContext.Provider value={value}>{children}</TiffanyContext.Provider>;
}

export function useTiffany(): TiffanyContextValue {
  const ctx = useContext(TiffanyContext);
  if (!ctx) throw new Error("useTiffany must be used within TiffanyProvider");
  return ctx;
}

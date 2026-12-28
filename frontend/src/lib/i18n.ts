export type Lang = "fa" | "en" | "tr";

export const LANGS: Record<Lang, { dir: "rtl" | "ltr"; name: string; locale: string }> = {
  fa: { dir: "rtl", name: "فارسی", locale: "fa-IR" },
  en: { dir: "ltr", name: "English", locale: "en-GB" },
  tr: { dir: "ltr", name: "Türkçe", locale: "tr-TR" },
};

export const LANG_ORDER: Lang[] = ["fa", "en", "tr"];
const KEY = "tiffany.lang";

export function readLang(): Lang {
  if (typeof window === "undefined") return "fa";
  try {
    const v = sessionStorage.getItem(KEY);
    if (v === "en" || v === "tr" || v === "fa") return v;
  } catch {}
  return "fa";
}

export function writeLang(next: Lang): void {
  if (typeof window === "undefined") return;
  try {
    if (next === "fa") sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, next);
  } catch {}
  document.documentElement.lang = next;
  document.documentElement.dir = LANGS[next].dir;
}

export function pickText(
  lang: Lang,
  fa: string,
  en?: string,
  tr?: string
): string {
  if (lang === "en") return en || fa;
  if (lang === "tr") return tr || en || fa;
  return fa;
}

export function pickTri(
  lang: Lang,
  obj?: { fa?: string; en?: string; tr?: string } | string | null
): string {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  const fa = obj.fa || "";
  if (lang === "en") return obj.en || fa;
  if (lang === "tr") return obj.tr || obj.en || fa;
  return fa;
}

export function fmtNum(lang: Lang, n: number): string {
  return new Intl.NumberFormat(LANGS[lang].locale).format(Math.round(Number(n) || 0));
}

export function fmtToman(lang: Lang, n: number): string {
  return `${fmtNum(lang, n)} ${pickText(lang, "تومان", "Toman", "Toman")}`;
}

export function fmtDate(lang: Lang, ms: number): string {
  const d = new Date(ms);
  const loc = LANGS[lang].locale;
  if (lang === "fa") {
    const wd = new Intl.DateTimeFormat(loc, { weekday: "long" }).format(d);
    const day = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long" }).format(d);
    return `${wd} ${day}`;
  }
  return new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long" }).format(d);
}

export function fmtTime(lang: Lang, ms: number): string {
  return new Intl.DateTimeFormat(LANGS[lang].locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ms));
}

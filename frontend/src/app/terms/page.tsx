"use client";

import Link from "next/link";
import { fmtNum, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon, type IconName } from "@/components/Icon";
import { NojavanSig } from "@/components/NojavanSig";

export default function TermsPage() {
  const { lang, settings } = useTiffany();
  const days = fmtNum(lang, settings.delivery_days);

  const sections: { id: string; ico: IconName; h: string; p: string[] }[] = [
    {
      id: "delivery",
      ico: "truck",
      h: pickText(lang, "ارسال رایگان و زمان تحویل", "Free Delivery", "Ücretsiz Teslimat"),
      p: [
        pickText(lang, "ارسال همه‌ی سفارش‌ها به سراسر ایران کاملاً رایگان است.", "Delivery is complimentary on every order.", "Tüm siparişlerde teslimat ücretsizdir."),
        pickText(
          lang,
          `سفارش‌ها نهایتاً ظرف ${days} روز کاری به دستت می‌رسند. جمعه‌ها و تعطیلات رسمی جزو روزهای کاری محاسبه نمی‌شوند.`,
          `Orders arrive within ${days} working days at most (excluding Fridays and public holidays).`,
          `Siparişin en geç ${days} iş günü içinde sana ulaşır.`
        ),
      ],
    },
    {
      id: "returns",
      ico: "refresh",
      h: pickText(lang, "تعویض و مرجوعی ۷ روزه", "7-Day Exchanges & Returns", "7 Gün Değişim ve İade"),
      p: [
        pickText(
          lang,
          "در صورت هرگونه ایراد در تاریخ مصرف، آسیب بسته‌بندی یا مغایرت کالا، بلافاصله کالا بدون هزینه تعویض یا مبلغ آن عودت داده می‌شود.",
          "Exchange or return any unworn piece within 7 days of delivery with its studio tags intact.",
          "Teslimattan sonraki 7 gün içinde giyilmemiş ve etiketi sağlam ürünü değiştirebilir ya da iade edebilirsin."
        ),
        pickText(
          lang,
          "در صورت وجود ایراد یا مغایرت سفارش، هزینه‌ی ارسال مجدد کاملاً بر عهده‌ی سوپرمارکت ولیعصر است.",
          "If an item arrives faulty or incorrect, سوپرمارکت ولیعصر covers all return shipping.",
          "Kusurlu veya yanlış ürünlerde tüm iade kargo masrafı bize aittir."
        ),
      ],
    },
    {
      id: "payment",
      ico: "card",
      h: pickText(lang, "پرداخت امن آنلاین (زرین‌پال)", "Secure Payment (ZarinPal)", "Güvenli Ödeme (ZarinPal)"),
      p: [
        pickText(lang, "تمام قیمت‌ها به تومان و شفاف بدون هزینه‌ی پنهان درج شده‌اند.", "All prices are listed in Toman with no hidden charges.", "Tüm fiyatlar Toman cinsindendir."),
        pickText(
          lang,
          "پرداخت آنلاین از طریق درگاه امن زرین‌پال انجام می‌شود و اطلاعات کارت بانکی فقط روی صفحه‌ی شاپرک/بانک وارد می‌شود و هیچ‌گاه در سرورهای سوپرمارکت ولیعصر ذخیره نمی‌شود.",
          "Payments are processed via ZarinPal’s encrypted gateway. Card details are never stored on سوپرمارکت ولیعصر’s servers.",
          "Ödemeler ZarinPal güvenli ödeme sayfası üzerinden alınır; kart bilgilerin asla sitemizde saklanmaz."
        ),
      ],
    },
    {
      id: "privacy",
      ico: "lock",
      h: pickText(lang, "حریم خصوصی و امنیت حساب", "Privacy & Account Security", "Gizlilik ve Hesap"),
      p: [
        pickText(
          lang,
          "اطلاعات حساب کاربری، آدرس، اندازه‌های بدن و سابقه سفارش‌ها با رمزنگاری استاندارد نگهداری شده و صرفاً برای ارسال و بهبود تجربه‌ی خرید تو استفاده می‌شود.",
          "Your account details, saved fit measurements and order history are encrypted and never shared with third parties.",
          "Hesap bilgilerin, ölçülerin ve sipariş geçmişin şifrelenerek saklanır ve üçüncü taraflarla paylaşılmaz."
        ),
        pickText(
          lang,
          "آمار بازدید سایت کاملاً ناشناس و بدون ذخیره‌ی آی‌پی ثبت می‌شود.",
          "Site analytics are aggregated anonymously without storing IP addresses.",
          "Ziyaret istatistikleri IP adresi saklanmadan anonim olarak tutulur."
        ),
      ],
    },
  ];

  return (
    <div className="editorial-page">
      <div className="topgap" />

      <header className="ed-page-head wrap">
        <div>
          <p className="eyebrow">VALIASR SUPERMARKET</p>
          <h1 className="display ed-hero-title" style={{ fontSize: "clamp(30px, 6vw, 44px)" }}>
            {pickText(lang, "قوانین و شرایط", "Terms & Policies", "Koşullar ve Politikalar")}
          </h1>
          <p className="lede" style={{ maxWidth: 560 }}>
            {pickText(
              lang,
              "شفاف، کوتاه و به زبان ساده؛ هر چیزی که لازم است درباره ارسال، تعویض، پرداخت و حریم خصوصی بدانی.",
              "Clear, plain-language studio policies covering delivery, returns, ZarinPal payments and privacy.",
              "Teslimat, değişim, ödeme ve gizlilik hakkında bilmen gereken her şey."
            )}
          </p>
        </div>

        <div className="terms-pills">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="chip">
              <Icon name={s.ico} size={14} />
              <span>{s.h}</span>
            </a>
          ))}
        </div>
      </header>

      <section className="ed-band wrap">
        <div className="policy-grid">
          {sections.map((s) => (
            <article key={s.id} id={s.id} className="policy-card">
              <div className="policy-head">
                <span className="policy-ico">
                  <Icon name={s.ico} size={19} />
                </span>
                <h2>{s.h}</h2>
              </div>
              <ul className="policy-list">
                {s.p.map((txt, i) => (
                  <li key={i}>{txt}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="ed-band wrap">
        <div className="ed-nav-cards">
          <Link href="/contact" className="ed-nav-card">
            <Icon name="store" size={22} />
            <div>
              <b>{pickText(lang, "شعبه‌ها و تماس", "Boutiques & contact", "Mağazalar")}</b>
              <span className="tiny">{pickText(lang, "سؤالی داری؟ مستقیم با شعبه‌ها یا سوپرمارکت ولیعصر تماس بگیر", "Questions? Reach any boutique", "Sorun mu var? Bize ulaş")}</span>
            </div>
            <Icon name="chevL" size={16} cls="chev" />
          </Link>

          <Link href="/about" className="ed-nav-card">
            <Icon name="info" size={22} />
            <div>
              <b>{pickText(lang, "درباره‌ی سوپرمارکت ولیعصر", "About سوپرمارکت ولیعصر", "Hakkımızda")}</b>
              <span className="tiny">{pickText(lang, "داستان برند و فلسفه‌ی طراحی ما", "Our story and design ethos", "Hikâyemiz")}</span>
            </div>
            <Icon name="chevL" size={16} cls="chev" />
          </Link>
        </div>
      </section>

      <div style={{ textAlign: "center", margin: "40px 0 24px" }}>
        <NojavanSig />
      </div>
    </div>
  );
}

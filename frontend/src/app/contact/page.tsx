"use client";

import Link from "next/link";
import { useState } from "react";
import { fmtNum, pickText, pickTri } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { NojavanSig } from "@/components/NojavanSig";

export default function ContactPage() {
  const { lang, settings, toast } = useTiffany();
  const [cityFilter, setCityFilter] = useState<string>("all");

  const cities = Array.from(new Set(settings.stores.map((s) => pickTri(lang, s.city)))).filter(Boolean);
  const filteredStores = settings.stores.filter(
    (s) => cityFilter === "all" || pickTri(lang, s.city) === cityFilter
  );

  const copyText = (val: string, label: string) => {
    try {
      navigator.clipboard?.writeText(val);
      toast(`${label} ${pickText(lang, "کپی شد", "copied", "kopyalandı")}`);
    } catch {}
  };

  return (
    <div className="editorial-page">
      <div className="topgap" />

      <header className="ed-page-head wrap">
        <div>
          <p className="eyebrow">
            {fmtNum(lang, settings.stores.length || 4)} {pickText(lang, "شعبه‌ی حضوری", "Physical boutiques", "Fiziksel mağaza")}
          </p>
          <h1 className="display ed-hero-title" style={{ fontSize: "clamp(30px, 6vw, 44px)" }}>
            {pickText(lang, "شعبه‌ها و تماس", "Boutiques & Contact", "Mağazalar ve İletişim")}
          </h1>
          <p className="lede" style={{ maxWidth: 560 }}>
            {pickText(
              lang,
              "برای خرید حضوری، پیگیری سفارش یا دریافت مشاوره می‌توانید به شعبه‌های سوپرمارکت ولیعصر مراجعه کنید یا با پشتیبانی در تماس باشید.",
              "Visit any سوپرمارکت ولیعصر boutique for in-person fitting, styling advice or exchanges — or reach our supermarket concierge directly.",
              "Yerinde deneme, stil danışmanlığı veya değişim için mağazalarımızı ziyaret edebilirsin."
            )}
          </p>
        </div>

        {cities.length > 1 && (
          <div className="tadm-seg" role="tablist" aria-label="Filter by city">
            <button
              type="button"
              className={cityFilter === "all" ? "on" : undefined}
              onClick={() => setCityFilter("all")}
            >
              {pickText(lang, "همه شهرها", "All cities", "Tümü")}
            </button>
            {cities.map((c) => (
              <button
                key={c}
                type="button"
                className={cityFilter === c ? "on" : undefined}
                onClick={() => setCityFilter(c)}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </header>

      <section className="ed-band wrap">
        <div className="boutique-grid">
          {filteredStores.map((s, idx) => (
            <article key={s.id} className="boutique-card">
              <div className="boutique-top">
                <div>
                  <span className="eyebrow">{pickTri(lang, s.city)}</span>
                  <h2 className="boutique-name">{pickTri(lang, s.name)}</h2>
                </div>
                <span className="boutique-num" dir="ltr">0{idx + 1}</span>
              </div>

              <div className="boutique-meta">
                <p className="bline">
                  <Icon name="pin" size={17} />
                  <span>{pickTri(lang, s.address)}</span>
                </p>

                {s.hours && s.hours.length === 2 && (
                  <p className="bline">
                    <Icon name="clock" size={17} />
                    <span>
                      {pickText(lang, "همه‌روزه", "Daily", "Her gün")}{" "}
                      <b dir="ltr">{s.hours[0]} – {s.hours[1]}</b>
                    </span>
                  </p>
                )}

                {s.phone && (
                  <a className="bline" href={`tel:${s.tel || s.phone}`}>
                    <Icon name="phone" size={17} />
                    <span dir="ltr">{s.phone}</span>
                  </a>
                )}

                {s.postal && (
                  <p className="bline">
                    <Icon name="mail" size={17} />
                    <span>
                      {pickText(lang, "کد پستی:", "Postcode:", "Posta kodu:")}{" "}
                      <span dir="ltr">{s.postal}</span>
                    </span>
                  </p>
                )}
              </div>

              <div className="boutique-acts">
                {s.phone && (
                  <a className="btn btn-ink btn-s" href={`tel:${s.tel || s.phone}`}>
                    <Icon name="phone" size={14} />
                    <span>{pickText(lang, "تماس", "Call", "Ara")}</span>
                  </a>
                )}
                <button
                  type="button"
                  className="btn btn-line btn-s"
                  onClick={() => copyText(pickTri(lang, s.address), pickText(lang, "آدرس", "Address", "Adres"))}
                >
                  <span>{pickText(lang, "کپی آدرس", "Copy address", "Adresi kopyala")}</span>
                </button>
                {s.postal && (
                  <button
                    type="button"
                    className="btn btn-quiet btn-s"
                    onClick={() => copyText(s.postal!, pickText(lang, "کد پستی", "Postcode", "Posta kodu"))}
                  >
                    <span>{pickText(lang, "کد پستی", "Postcode", "Kod")}</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="ed-band wrap">
        <div className="concierge-card">
          <div>
            <p className="eyebrow">{pickText(lang, "پشتیبانی سفارش آنلاین", "Online Concierge", "Online Destek")}</p>
            <h2 className="serif" style={{ fontSize: 24, marginTop: 4 }}>
              {pickText(lang, "سؤالی درباره سایز یا سفارش داری؟", "Need sizing or order help?", "Beden veya sipariş desteği mi lazım?")}
            </h2>
            <p className="lede">
              {pickText(
                lang,
                "تیم پشتیبانی سوپرمارکت ولیعصر از طریق چت آنلاین، تیکت، اینستاگرام و تلفن پاسخگوی تمامی سؤالات شماست.",
                "Our supermarket team responds on Instagram DM and email for sizing guidance, stock checks and order tracking.",
                "Stüdyo ekibimiz Instagram ve e-posta üzerinden tüm sorularını yanıtlıyor."
              )}
            </p>
          </div>

          <div className="concierge-links">
            <a className="btn btn-ink" href={settings.instagram_url} target="_blank" rel="noopener noreferrer" dir="ltr">
              <Icon name="instagram" size={17} />
              <span>@{settings.instagram}</span>
            </a>
            <a className="btn btn-line" href={`mailto:${settings.email}`} dir="ltr">
              <Icon name="mail" size={17} />
              <span>{settings.email}</span>
            </a>
            <Link className="btn btn-quiet" href="/terms">
              <Icon name="doc" size={16} />
              <span>{pickText(lang, "قوانین ارسال و تعویض", "Terms & returns", "Koşullar")}</span>
            </Link>
          </div>
        </div>
      </section>

      <div style={{ textAlign: "center", margin: "40px 0 24px" }}>
        <NojavanSig />
      </div>
    </div>
  );
}

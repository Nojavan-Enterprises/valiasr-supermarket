import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "سوپرمارکت ولیعصر | خرید آنلاین با ارسال فوری",
  description: "سوپرمارکت آنلاین ولیعصر — ارسال فوری زیر ۴۵ دقیقه، پرداخت آنلاین زرین‌پال و پرداخت درب منزل.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/assets/icons/favicon-32.png", sizes: "32x32" }],
    apple: "/assets/icons/icon-180.png",
  },
};

const initScript = `
(function(){
  try {
    var l = sessionStorage.getItem('tiffany.lang');
    if (l === 'en' || l === 'tr') {
      document.documentElement.lang = l;
      document.documentElement.dir = 'ltr';
    }
    var t = localStorage.getItem('valiasr.theme');
    if (t === 'light' || t === 'dark' || t === 'auto') {
      document.documentElement.dataset.theme = t;
    } else {
      document.documentElement.dataset.theme = 'light';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" data-theme="light" data-colour="always" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#EA4C2B" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#0E1522" media="(prefers-color-scheme: dark)" />
        <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/iranyekanx-fanum.woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: initScript }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

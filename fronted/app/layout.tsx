import type { Metadata } from "next";
import Script from "next/script";
import { assetUrl } from "../src/assets";
import { AppShell } from "../src/Components/Commun/AppShell";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  "https://otakuverse.yariferrera114.workers.dev";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "OtakuVerse | Anime, manga, manhwa y más",
    template: "%s | OtakuVerse",
  },
  description:
    "Descubre y disfruta anime, manga, manhwa, manhua, comics, webtoons y novelas ligeras en OtakuVerse.",
  applicationName: "OtakuVerse",
  icons: { icon: assetUrl("/favicon.svg") },
  openGraph: {
    type: "website",
    siteName: "OtakuVerse",
    title: "OtakuVerse | Anime, manga, manhwa y más",
    description:
      "Descubre y disfruta anime, manga, manhwa, manhua, comics, webtoons y novelas ligeras.",
  },
  twitter: {
    card: "summary_large_image",
    title: "OtakuVerse | Anime, manga, manhwa y más",
    description:
      "Descubre y disfruta anime, manga, manhwa, manhua, comics, webtoons y novelas ligeras.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className="ov-root overflow-x-clip [color-scheme:dark] [--app-background:#0c0d13] [--app-surface:#171923] [--app-primary:#a78bfa] [--app-secondary:#fb7185] [--app-highlight:#f5b544] [--app-text:#f5f5f7] [--app-muted:#a1a1aa] data-[theme=sakura-night]:[--app-background:#160f19] data-[theme=sakura-night]:[--app-surface:#241827] data-[theme=sakura-night]:[--app-primary:#f472b6] data-[theme=sakura-night]:[--app-secondary:#fb7185] data-[theme=sakura-night]:[--app-highlight:#fbbf24] data-[theme=sakura-night]:[--app-text:#fff1f7] data-[theme=sakura-night]:[--app-muted:#c4a8b8] data-[theme=ocean-blue]:[--app-background:#0b1220] data-[theme=ocean-blue]:[--app-surface:#142338] data-[theme=ocean-blue]:[--app-primary:#38bdf8] data-[theme=ocean-blue]:[--app-secondary:#2dd4bf] data-[theme=ocean-blue]:[--app-highlight:#fbbf24] data-[theme=ocean-blue]:[--app-text:#f1f5f9] data-[theme=ocean-blue]:[--app-muted:#9fb0c5] data-[theme=paper-manga]:[--app-background:#f5f1e8] data-[theme=paper-manga]:[--app-surface:#fffdf8] data-[theme=paper-manga]:[--app-primary:#6d28d9] data-[theme=paper-manga]:[--app-secondary:#db4567] data-[theme=paper-manga]:[--app-highlight:#b7791f] data-[theme=paper-manga]:[--app-text:#211d24] data-[theme=paper-manga]:[--app-muted:#69616b] data-[theme=paper-manga]:[color-scheme:light] max-[760px]:[width:100%] max-[760px]:[max-width:100%]"
    >
      <head>
        <link rel="preconnect" href="https://s4.anilist.co" crossOrigin="anonymous" />
        <link
          rel="preconnect"
          href="https://otakuverse-cooren.yariferrera114.workers.dev"
          crossOrigin="anonymous"
        />
      </head>
      <body className="ov-body m-0 min-w-[320px] overflow-x-clip bg-[radial-gradient(ellipse_at_82%_0%,color-mix(in_srgb,var(--app-primary)_12%,transparent),transparent_38rem),var(--app-background)] bg-fixed text-[var(--app-text)] [font-family:Inter,_ui-sans-serif,_system-ui,_sans-serif] transition-colors duration-[180ms] [&_img]:[max-width:100%] motion-reduce:[&_*]:[scroll-behavior:auto] motion-reduce:[&_*]:[transition-duration:0.01ms] motion-reduce:[&_*]:[animation-duration:0.01ms] max-[760px]:[width:100%] max-[760px]:[max-width:100%] max-[319px]:[min-width:0]">
        <AppShell>{children}</AppShell>
        <Script
          async
          crossOrigin="anonymous"
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4193119678150994"
          strategy="lazyOnload"
        />
      </body>
    </html>
  );
}

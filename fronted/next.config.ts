import type { NextConfig } from "next";

const apiUrl =
  process.env.NEXT_PUBLIC_API_URL?.trim() ||
  process.env.VITE_API_URL?.trim();
const githubPages = process.env.GITHUB_PAGES === "true";
const basePath = githubPages ? "/OtakuVerse" : "";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
  ...(githubPages
    ? {
        output: "export",
        basePath,
        assetPrefix: `${basePath}/`,
        trailingSlash: true,
      }
    : {}),
  env: {
    ...(apiUrl ? { NEXT_PUBLIC_API_URL: apiUrl } : {}),
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  images: {
    unoptimized: githubPages,
    remotePatterns: [
      { protocol: "https", hostname: "s4.anilist.co" },
      { protocol: "https", hostname: "otakuverse-cooren.yariferrera114.workers.dev" },
      { protocol: "https", hostname: "otakuverse-8jej.onrender.com" },
      { protocol: "https", hostname: "artworks.thetvdb.com" },
    ],
  },
  ...(!githubPages
    ? {
        async redirects() {
          return [
            {
              source: "/anime/:path*",
              destination: "/animes/:path*",
              permanent: true,
            },
            { source: "/mangas", destination: "/manga", permanent: true },
          ];
        },
      }
    : {}),
};

export default nextConfig;

import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());

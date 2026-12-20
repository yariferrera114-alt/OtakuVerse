import type { NextConfig } from "next";

const apiUrl =
  process.env.NEXT_PUBLIC_API_URL?.trim() ||
  process.env.VITE_API_URL?.trim();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
  ...(apiUrl ? { env: { NEXT_PUBLIC_API_URL: apiUrl } } : {}),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "s4.anilist.co" },
      { protocol: "https", hostname: "otakuverse-cooren.yariferrera114.workers.dev" },
      { protocol: "https", hostname: "otakuverse-8jej.onrender.com" },
      { protocol: "https", hostname: "artworks.thetvdb.com" },
    ],
  },
  async redirects() {
    return [
      { source: "/anime", destination: "/animes", permanent: true },
      { source: "/mangas", destination: "/manga", permanent: true },
    ];
  },
};

export default nextConfig;

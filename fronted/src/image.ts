export function optimizeAniListImage(
  url?: string | null,
  size: "small" | "medium" | "large" | "extraLarge" = "large",
): string | undefined {
  if (!url) return undefined;
  // AniList cover images: swap size segment to avoid downloading oversized variants.
  if (url.includes("anilistcdn/media/") && /\/(small|medium|large|extraLarge)\//.test(url)) {
    return url.replace(/\/(small|medium|large|extraLarge)\//, `/${size}/`);
  }
  return url;
}

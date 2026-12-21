export type MangaCategory = "manga" | "manhwa" | "manhua" | "comics";
export type MangaPrimaryCategory =
  | MangaCategory
  | "webtoons"
  | "lightNovels"
  | "adult";

type CategorySource = {
  primaryCategory?: string | null;
  originalCategory?: string | null;
  originalLanguage?: string | null;
  origin?: string | null;
  countryOrigin?: string | null;
  countryOfOrigin?: string | null;
  format?: string | null;
  type?: string | null;
  ageRating?: string | null;
  contentRating?: string | null;
  rating?: string | null;
  is18plus?: boolean;
  isAdult?: boolean;
  adult?: boolean;
  nsfw?: boolean;
  tags?: Array<string | { name?: string | null; tag?: string | null }>;
  genres?: Array<string | { name?: string | null; tag?: string | null }>;
};

const ADULT_MARKERS =
  /\b(?:hentai|ecchi|erotic|porn|nsfw|smut|lewd|uncensored|futanari|paizuri|r18|nc 17)\b/i;

const ADULT_LABELS = new Set([
  "adult",
  "adult manga",
  "adult comic",
  "adult comics",
  "adult webtoon",
  "adult manhwa",
  "adult content",
  "adult only",
  "mature",
  "mature content",
  "explicit",
  "explicit content",
  "18 plus",
  "18",
  "r 18",
  "18 and over",
  "r rated",
  "rx",
]);

function normalized(value?: string | null) {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[\p{M}]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeMangaCategory(value?: string | null): MangaPrimaryCategory | null {
  const category = normalized(value);
  if (!category) return null;
  if (ADULT_LABELS.has(category) || ADULT_MARKERS.test(category)) return "adult";
  if (category.includes("webtoon") || category.includes("web comic")) return "webtoons";
  if (
    category.includes("light novel") ||
    category === "novel" ||
    category === "novels" ||
    category === "lightnovel"
  ) {
    return "lightNovels";
  }
  if (
    category === "manga" ||
    category === "ja" ||
    category === "jp" ||
    category === "japanese" ||
    category.includes("japanese manga")
  ) {
    return "manga";
  }
  if (
    category === "manhwa" ||
    category === "ko" ||
    category === "kr" ||
    category === "korean" ||
    category.includes("korean comic")
  ) {
    return "manhwa";
  }
  if (
    category === "manhua" ||
    category === "cn" ||
    category === "zh" ||
    category === "chinese" ||
    category.includes("chinese comic")
  ) {
    return "manhua";
  }
  if (
    category === "comics" ||
    category === "comic" ||
    category === "en" ||
    category === "english" ||
    category === "oel" ||
    category.includes("comic book") ||
    category.includes("western comic")
  ) {
    return "comics";
  }
  return null;
}

function containsAdultMetadata(value?: string | null) {
  const label = normalized(value);
  return ADULT_LABELS.has(label) || ADULT_MARKERS.test(label);
}

function containsRestrictedRating(value?: string | null) {
  const label = normalized(value);
  return (
    containsAdultMetadata(label) ||
    /\b(?:mature|restricted|nc 17|r 18|18 plus|18 and over)\b/i.test(label)
  );
}

export function isAdultManga(source: CategorySource) {
  const tags = [...(source.tags ?? []), ...(source.genres ?? [])];
  return (
    source.is18plus === true ||
    source.isAdult === true ||
    source.adult === true ||
    source.nsfw === true ||
    normalizeMangaCategory(source.primaryCategory) === "adult" ||
    normalizeMangaCategory(source.originalCategory) === "adult" ||
    containsRestrictedRating(source.ageRating) ||
    containsRestrictedRating(source.contentRating) ||
    containsRestrictedRating(source.rating) ||
    tags.some((tag) =>
      containsAdultMetadata(typeof tag === "string" ? tag : tag.name ?? tag.tag),
    )
  );
}

export function mangaCategoryOf(source: CategorySource): MangaPrimaryCategory | null {
  if (isAdultManga(source)) return "adult";
  const taggedCategory = [...(source.tags ?? []), ...(source.genres ?? [])]
    .map((tag) =>
      normalizeMangaCategory(typeof tag === "string" ? tag : tag.name ?? tag.tag),
    )
    .find((category) => category === "webtoons");
  if (taggedCategory) return taggedCategory;
  const explicitFormat = normalizeMangaCategory(source.format);
  if (
    explicitFormat === "webtoons" ||
    explicitFormat === "lightNovels" ||
    explicitFormat === "manhwa" ||
    explicitFormat === "manhua" ||
    explicitFormat === "comics"
  ) {
    return explicitFormat;
  }
  return (
    normalizeMangaCategory(source.primaryCategory) ??
    normalizeMangaCategory(source.originalCategory) ??
    normalizeMangaCategory(source.origin) ??
    normalizeMangaCategory(source.countryOrigin) ??
    normalizeMangaCategory(source.countryOfOrigin) ??
    normalizeMangaCategory(source.originalLanguage) ??
    normalizeMangaCategory(source.type) ??
    explicitFormat
  );
}

export function belongsToMangaCategory(
  source: CategorySource,
  category?: MangaCategory,
) {
  if (!category) return !isAdultManga(source);
  return !isAdultManga(source) && mangaCategoryOf(source) === category;
}
